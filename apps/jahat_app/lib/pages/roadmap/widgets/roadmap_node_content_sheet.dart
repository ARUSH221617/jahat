import 'package:flutter/material.dart';
import 'package:flutter_markdown/flutter_markdown.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:jahat/config/theme/app_dimensions.dart';
import 'package:jahat/models/roadmap/roadmap_model.dart';
import 'package:url_launcher/url_launcher.dart';

/// Displays node-type-specific content for reading, task, and consultation
/// roadmap nodes (`T045`).
Future<void> showRoadmapNodeContentSheet({
  required BuildContext context,
  required RoadmapNode node,
  required Future<void> Function({required double score, required int stars})
      onComplete,
}) {
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(20)),
    ),
    builder: (ctx) => _RoadmapNodeContentSheet(
      node: node,
      onComplete: onComplete,
    ),
  );
}

class _RoadmapNodeContentSheet extends StatefulWidget {
  final RoadmapNode node;
  final Future<void> Function({required double score, required int stars})
      onComplete;

  const _RoadmapNodeContentSheet({
    required this.node,
    required this.onComplete,
  });

  @override
  State<_RoadmapNodeContentSheet> createState() =>
      _RoadmapNodeContentSheetState();
}

class _RoadmapNodeContentSheetState extends State<_RoadmapNodeContentSheet> {
  final TextEditingController _textController = TextEditingController();
  final Map<int, bool> _checklistStates = {};
  bool _isSubmitting = false;

  @override
  void dispose() {
    _textController.dispose();
    super.dispose();
  }

  Future<void> _handleComplete() async {
    if (_isSubmitting) return;
    final config = widget.node.config;

    double score = 100.0;
    int stars = 3;

    if (widget.node.type == RoadmapNodeType.task) {
      final checklist = config?['checklist'] as List<dynamic>?;
      final hasText = _textController.text.trim().isNotEmpty;
      if (checklist != null && checklist.isNotEmpty) {
        final checkedCount =
            _checklistStates.values.where((checked) => checked).length;
        if (checkedCount == 0 && !hasText) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(
              content: Text('لطفاً حداقل یک مورد از چک‌لیست یا پاسخ تمرین را ثبت کنید.'),
            ),
          );
          return;
        }
        score = ((checkedCount / checklist.length) * 100).clamp(0, 100);
        stars = score >= 90 ? 3 : (score >= 70 ? 2 : 1);
      } else if (!hasText) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('لطفاً پاسخ تمرین خود را بنویسید.')),
        );
        return;
      }
    }

    setState(() => _isSubmitting = true);
    try {
      await widget.onComplete(score: score, stars: stars);
      if (mounted) Navigator.pop(context);
    } finally {
      if (mounted) setState(() => _isSubmitting = false);
    }
  }

  Future<void> _openBookingUrl(String urlString) async {
    final uri = Uri.tryParse(urlString);
    if (uri == null) return;
    final launched = await launchUrl(uri, mode: LaunchMode.externalApplication);
    if (!launched && mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('خطا در باز کردن لینک رزرو')),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final config = widget.node.config;
    return Padding(
      padding: EdgeInsets.only(
        bottom: MediaQuery.of(context).viewInsets.bottom + AppDimensions.space24,
        left: AppDimensions.space24,
        right: AppDimensions.space24,
        top: AppDimensions.space24,
      ),
      child: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              children: [
                Icon(
                  switch (widget.node.type) {
                    RoadmapNodeType.readingLesson => Icons.menu_book_rounded,
                    RoadmapNodeType.consultation => Icons.support_agent_rounded,
                    _ => Icons.task_alt_rounded,
                  },
                  color: JahatColors.primary,
                ),
                const SizedBox(width: AppDimensions.space8),
                Expanded(
                  child: Text(
                    widget.node.title,
                    style: const TextStyle(
                      fontFamily: 'IRANYekan',
                      fontSize: 18,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: AppDimensions.space16),
            _buildBody(config),
            const SizedBox(height: AppDimensions.space24),
            ElevatedButton(
              onPressed: _isSubmitting ? null : _handleComplete,
              child: _isSubmitting
                  ? const SizedBox(
                      width: 20,
                      height: 20,
                      child: CircularProgressIndicator(strokeWidth: 2),
                    )
                  : Text(switch (widget.node.type) {
                      RoadmapNodeType.readingLesson => 'تکمیل مطالعه',
                      RoadmapNodeType.consultation => 'ثبت انجام جلسه',
                      _ => 'ارسال و ثبت تمرین',
                    }),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildBody(Map<String, dynamic>? config) {
    switch (widget.node.type) {
      case RoadmapNodeType.readingLesson:
        final markdownText =
            config?['content']?.toString() ??
            widget.node.description ??
            'محتوای درس‌نامه در این بخش نمایش داده می‌شود.';
        return MarkdownBody(data: markdownText);

      case RoadmapNodeType.task:
        final checklist = config?['checklist'] as List<dynamic>?;
        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            if (widget.node.description != null &&
                widget.node.description!.isNotEmpty) ...[
              Text(
                widget.node.description!,
                style: const TextStyle(fontFamily: 'IRANSans', fontSize: 14),
              ),
              const SizedBox(height: AppDimensions.space12),
            ],
            if (checklist != null && checklist.isNotEmpty) ...[
              ...checklist.asMap().entries.map((entry) {
                return CheckboxListTile(
                  contentPadding: EdgeInsets.zero,
                  title: Text(entry.value.toString()),
                  value: _checklistStates[entry.key] ?? false,
                  onChanged: (val) => setState(() {
                    _checklistStates[entry.key] = val ?? false;
                  }),
                );
              }),
              const SizedBox(height: AppDimensions.space12),
            ],
            TextField(
              controller: _textController,
              maxLines: 3,
              decoration: const InputDecoration(
                labelText: 'پاسخ یا توضیحات تمرین (قابل بررسی توسط مربی)',
                border: OutlineInputBorder(),
              ),
            ),
          ],
        );

      case RoadmapNodeType.consultation:
        final duration = (config?['durationMinutes'] as num?)?.toInt() ?? 30;
        final bookingUrl = config?['bookingUrl']?.toString();
        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(
              widget.node.description ??
                  'برای پیشرفت در مسیر، جلسه مشاوره اختصاصی خود را رزرو کنید.',
              style: const TextStyle(fontFamily: 'IRANSans', fontSize: 14),
            ),
            const SizedBox(height: AppDimensions.space12),
            Text(
              'مدت جلسه: $duration دقیقه',
              style: const TextStyle(
                fontFamily: 'IRANSans',
                fontWeight: FontWeight.w600,
              ),
            ),
            if (bookingUrl != null && bookingUrl.isNotEmpty) ...[
              const SizedBox(height: AppDimensions.space12),
              OutlinedButton.icon(
                onPressed: () => _openBookingUrl(bookingUrl),
                icon: const Icon(Icons.open_in_new_rounded, size: 18),
                label: const Text('باز کردن لینک رزرو جلسه'),
              ),
            ],
          ],
        );

      default:
        return Text(widget.node.description ?? '');
    }
  }
}
