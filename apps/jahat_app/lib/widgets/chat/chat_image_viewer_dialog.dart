import 'dart:io';

import 'package:cached_network_image/cached_network_image.dart';
import 'package:material_ui/material_ui.dart';
import 'package:jahat/config/theme/app_colors.dart';
import 'package:url_launcher/url_launcher.dart';

/// Full-screen interactive pinch-to-zoom image viewer dialog for chat images.
class ChatImageViewerDialog extends StatelessWidget {
  final String imageUrl;
  final String? title;

  const ChatImageViewerDialog({super.key, required this.imageUrl, this.title});

  static Future<void> show(
    BuildContext context, {
    required String imageUrl,
    String? title,
  }) {
    return showDialog<void>(
      context: context,
      barrierColor: Colors.black.withValues(alpha: 0.9),
      builder: (ctx) => ChatImageViewerDialog(imageUrl: imageUrl, title: title),
    );
  }

  bool get _isLocalFile =>
      !imageUrl.startsWith('http://') && !imageUrl.startsWith('https://');

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.transparent,
      body: SafeArea(
        child: Stack(
          children: [
            // Interactive Zoom/Pan Canvas
            Center(
              child: InteractiveViewer(
                minScale: 0.8,
                maxScale: 4.5,
                clipBehavior: Clip.none,
                child: _buildImageContent(),
              ),
            ),

            // Top Control Bar
            Positioned(
              top: 8,
              left: 12,
              right: 12,
              child: Directionality(
                textDirection: TextDirection.rtl,
                child: Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 14,
                    vertical: 8,
                  ),
                  decoration: BoxDecoration(
                    color: Colors.black54,
                    borderRadius: BorderRadius.circular(16),
                  ),
                  child: Row(
                    children: [
                      IconButton(
                        icon: const Icon(
                          Icons.close_rounded,
                          color: Colors.white,
                        ),
                        tooltip: 'بستن',
                        onPressed: () => Navigator.of(context).pop(),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          title ?? 'تصویر گفتگو',
                          style: const TextStyle(
                            fontFamily: 'IRANSans',
                            fontSize: 13.5,
                            fontWeight: FontWeight.bold,
                            color: Colors.white,
                          ),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                        ),
                      ),
                      if (!_isLocalFile)
                        IconButton(
                          icon: const Icon(
                            Icons.open_in_browser_rounded,
                            color: Colors.white70,
                          ),
                          tooltip: 'باز کردن در مرورگر',
                          onPressed: () async {
                            final uri = Uri.tryParse(imageUrl);
                            if (uri != null) {
                              await launchUrl(
                                uri,
                                mode: LaunchMode.externalApplication,
                              );
                            }
                          },
                        ),
                    ],
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildImageContent() {
    if (_isLocalFile) {
      final file = File(imageUrl);
      if (file.existsSync()) {
        return Image.file(
          file,
          fit: BoxFit.contain,
          errorBuilder: (_, _, _) => _buildErrorPlaceholder(),
        );
      }
    }

    return CachedNetworkImage(
      imageUrl: imageUrl,
      fit: BoxFit.contain,
      placeholder: (context, url) => const Center(
        child: SizedBox(
          width: 36,
          height: 36,
          child: CircularProgressIndicator(
            color: JahatColors.primary,
            strokeWidth: 2.5,
          ),
        ),
      ),
      errorWidget: (context, url, error) => _buildErrorPlaceholder(),
    );
  }

  Widget _buildErrorPlaceholder() {
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: const [
        Icon(Icons.broken_image_rounded, color: Colors.white54, size: 54),
        SizedBox(height: 10),
        Text(
          'خطا در بارگذاری تصویر',
          style: TextStyle(
            fontFamily: 'IRANSans',
            color: Colors.white70,
            fontSize: 13,
          ),
        ),
      ],
    );
  }
}
