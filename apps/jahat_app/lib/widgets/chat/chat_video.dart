import 'dart:io';

import 'package:jahat/widgets/atoms/jahat_skeleton.dart';
import 'package:material_ui/material_ui.dart';
import 'package:video_player/video_player.dart';

/// Allocate a decoder only after the user requests playback.
class ChatVideo extends StatefulWidget {
  const ChatVideo({super.key, required this.source, required this.onOpen});
  final String source;
  final VoidCallback onOpen;

  @override
  State<ChatVideo> createState() => _ChatVideoState();
}

class _ChatVideoState extends State<ChatVideo> {
  VideoPlayerController? _player;
  bool _failed = false;

  Future<void> _play() async {
    final path = widget.source;
    final uri = Uri.tryParse(path);
    final player =
        uri != null && (uri.scheme == 'https' || uri.scheme == 'http')
        ? VideoPlayerController.networkUrl(uri)
        : VideoPlayerController.file(File(path));
    setState(() {
      _player = player;
      _failed = false;
    });
    try {
      await player.initialize();
      if (mounted) await player.play();
    } catch (_) {
      if (mounted) {
        setState(() {
          _failed = true;
          _player = null;
        });
        await player.dispose();
      }
    }
  }

  @override
  void dispose() {
    _player?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final player = _player;
    return Directionality(
      textDirection: TextDirection.ltr,
      child: ClipRRect(
        borderRadius: BorderRadius.circular(12),
        child: ColoredBox(
          color: Colors.black87,
          child: AspectRatio(
            aspectRatio: 16 / 9,
            child: player == null
                ? Center(
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        IconButton(
                          iconSize: 44,
                          color: Colors.white,
                          tooltip: _failed ? 'تلاش مجدد' : 'پخش ویدیو',
                          icon: Icon(
                            _failed
                                ? Icons.refresh
                                : Icons.play_circle_fill_rounded,
                          ),
                          onPressed: _play,
                        ),
                        if (_failed)
                          IconButton(
                            onPressed: widget.onOpen,
                            tooltip: 'باز کردن ویدیو',
                            color: Colors.white,
                            icon: const Icon(Icons.open_in_new),
                          ),
                      ],
                    ),
                  )
                : ValueListenableBuilder(
                    valueListenable: player,
                    builder: (_, value, _) {
                      if (value.hasError) {
                        return Center(
                          child: IconButton(
                            onPressed: widget.onOpen,
                            tooltip: 'باز کردن ویدیو',
                            color: Colors.white,
                            icon: const Icon(Icons.open_in_new),
                          ),
                        );
                      }
                      if (!value.isInitialized) {
                        return const JahatSkeleton.rectangular(
                          width: double.infinity,
                          height: double.infinity,
                        );
                      }
                      return Stack(
                        alignment: Alignment.center,
                        children: [
                          AspectRatio(
                            aspectRatio: value.aspectRatio,
                            child: VideoPlayer(player),
                          ),
                          Positioned.fill(
                            child: InkWell(
                              onTap: value.isPlaying
                                  ? player.pause
                                  : player.play,
                              child: value.isPlaying
                                  ? null
                                  : const Icon(
                                      Icons.play_circle,
                                      color: Colors.white,
                                      size: 44,
                                    ),
                            ),
                          ),
                          Positioned(
                            bottom: 0,
                            left: 0,
                            right: 0,
                            child: VideoProgressIndicator(
                              player,
                              allowScrubbing: true,
                            ),
                          ),
                        ],
                      );
                    },
                  ),
          ),
        ),
      ),
    );
  }
}
