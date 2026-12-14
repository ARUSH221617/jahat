import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';

/// Forensic floating watermark overlay (PRD FR-7) — deters screen recording
/// and allows tracing a leaked capture back to the viewing account/session.
///
/// ## Visible layer (implemented here — Flutter)
/// Renders a semi-transparent badge that floats on a Lissajous trajectory.
/// The badge content is per-viewer (userId + short fingerprint + timestamp)
/// so a screenshot / screen-record can be correlated to server logs even
/// after crop / re-encode. The trajectory is seeded by [userId] so each
/// viewer sees a distinct motion pattern — cropping one corner never removes
/// the mark for all viewers.
///
/// ## Three recommended layers to make leaks traceable
///
/// 1. **Visible forensic overlay (this widget)** — cheapest & immediate.
///    Each playback session renders `JHT-{userIdShort}-{sessionHash}` plus a
///    rolling UTC timestamp. Truncated to 6–8 chars for privacy, full value
///    is logged server-side in `analytics.trackLessonProgress / mediaAccessLog`.
///    Moving badge + low opacity stops naive crop; support can identify the
///    source from a single frame.
///
/// 2. **Invisible LSB / DCT frame watermark (transcoder-worker)** — robust.
///    At HLS transcode time, embed the viewer's `userId` + `sessionId` into
///    LSBs of I-frames (or DCT coefficients for re-encode resilience) via
///    `server/transcoder-worker` FFmpeg filter (`-vf` custom). Survives
///    re-encoding and cropping; extracted offline with a private key. Requires
///    per-session variant or per-user key — generate N variants of the
///    manifest or embed at edge (Cloudflare Worker / Nginx `sub_filter`).
///
/// 3. **HLS session fingerprint (edge / core-api)** — behavioural trace.
///    Inject a per-session pattern into the HLS delivery itself: unique
///    ordering of segment URLs, a 1-frame invisible delay every N seconds
///    keyed by `userId`, or an inaudible audio watermark (18–20 kHz chirp).
///    Log `sessionId ↔ segmentPattern` in core-api; matching a leaked file's
///    pattern against logs identifies the account without touching video
///    pixels. Pairs well with (1) for a visible + invisible defence.
///
/// For maximum protection deploy all three; this widget alone already raises
/// the bar significantly because every frame carries a viewer-specific code.
class FloatingVideoWatermark extends StatefulWidget {
  /// Stable viewer identifier (userId / mobile hash). Shown truncated.
  final String userId;

  /// Optional client IP or session short hash for extra correlation.
  final String? clientIp;

  /// Raw session / request id to derive a short fingerprint from.
  final String? sessionId;

  /// Lesson / asset id included in the fingerprint log (not rendered verbatim).
  final String? lessonId;

  final double opacity;

  const FloatingVideoWatermark({
    super.key,
    required this.userId,
    this.clientIp,
    this.sessionId,
    this.lessonId,
    this.opacity = 0.28,
  });

  @override
  State<FloatingVideoWatermark> createState() => _FloatingVideoWatermarkState();
}

class _FloatingVideoWatermarkState extends State<FloatingVideoWatermark>
    with SingleTickerProviderStateMixin {
  late final AnimationController _motionController;

  /// Seed derived from userId so each viewer follows a distinct path.
  double get _phaseSeed {
    var h = 0;
    for (final c in widget.userId.codeUnits) {
      h = (h * 31 + c) & 0x7fffffff;
    }
    return (h % 360) * math.pi / 180.0;
  }

  String get _shortUserId {
    final raw = widget.userId.trim();
    if (raw.isEmpty) return '—';
    if (raw.length <= 8) return raw.toUpperCase();
    return '${raw.substring(0, 4).toUpperCase()}…${raw.substring(raw.length - 4).toUpperCase()}';
  }

  String get _shortSession {
    final s = (widget.sessionId ?? widget.clientIp ?? '').trim();
    if (s.isEmpty) return '';
    final cleaned = s.replaceAll(RegExp(r'[^a-zA-Z0-9]'), '');
    if (cleaned.isEmpty) return '';
    return cleaned.substring(0, math.min(6, cleaned.length)).toUpperCase();
  }

  String _utcStamp() {
    final now = DateTime.now().toUtc();
    String two(int v) => v.toString().padLeft(2, '0');
    return '${two(now.hour)}:${two(now.minute)}:${two(now.second)} UTC';
  }

  @override
  void initState() {
    super.initState();
    _motionController = AnimationController(
      vsync: this,
      duration: const Duration(seconds: 18),
    )..repeat();
  }

  @override
  void dispose() {
    _motionController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final shortSess = _shortSession;
    final codeLine = shortSess.isEmpty
        ? 'JHT-$_shortUserId'
        : 'JHT-$_shortUserId • $shortSess';
    final subLine = _utcStamp();

    final watermarkBadge = Opacity(
      opacity: widget.opacity,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
        decoration: BoxDecoration(
          color: Colors.black.withValues(alpha: 0.35),
          borderRadius: BorderRadius.circular(6),
          border: Border.all(
            color: Colors.white.withValues(alpha: 0.15),
            width: 0.5,
          ),
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(
              codeLine,
              style: const TextStyle(
                fontFamily: 'monospace',
                color: Colors.white,
                fontSize: 10,
                fontWeight: FontWeight.bold,
                letterSpacing: 1.1,
              ),
            ),
            Text(
              subLine,
              style: const TextStyle(
                fontFamily: 'monospace',
                color: Colors.white70,
                fontSize: 8,
                letterSpacing: 0.6,
              ),
            ),
          ],
        ),
      ),
    );

    return IgnorePointer(
      child: AnimatedBuilder(
        animation: _motionController,
        child: watermarkBadge,
        builder: (context, child) {
          final t = _motionController.value * 2 * math.pi;
          final seed = _phaseSeed;
          // Per-viewer Lissajous — phase offset by userId hash so
          // simultaneous captures follow visibly different paths.
          final alignX = 0.65 * math.sin(t + seed);
          final alignY = 0.65 * math.sin(t * 0.7 + 0.5 + seed * 0.6);

          return Align(alignment: Alignment(alignX, alignY), child: child);
        },
      ),
    );
  }
}
