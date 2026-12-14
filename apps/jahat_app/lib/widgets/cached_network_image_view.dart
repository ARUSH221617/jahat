import 'dart:typed_data';

import 'package:jahat/services/api.dart';
import 'package:jahat/utils/env.dart';
import 'package:jahat/utils/xor_cipher.dart';
import 'package:jahat/widgets/atoms/jahat_skeleton.dart';
import 'package:material_ui/material_ui.dart';
import 'package:hooks_riverpod/hooks_riverpod.dart';

class CachedNetworkImageView extends ConsumerStatefulWidget {
  final List<String> pathSegments;
  final double? width;
  final double? height;
  final BoxFit fit;
  final Color? color;
  final BlendMode? colorBlendMode;
  final BorderRadius? borderRadius;
  final Widget? placeholder;
  final Widget? errorWidget;

  const CachedNetworkImageView({
    super.key,
    required this.pathSegments,
    this.width,
    this.height,
    this.fit = BoxFit.cover,
    this.borderRadius,
    this.placeholder,
    this.errorWidget,
    this.color,
    this.colorBlendMode,
  });

  @override
  ConsumerState<CachedNetworkImageView> createState() =>
      _CachedNetworkImageViewState();
}

class _CachedNetworkImageViewState
    extends ConsumerState<CachedNetworkImageView> {
  late Future<CachedImageResult> _future;
  final XorCipher cipher = XorCipher(Env.get('XOR_CIPHER_KEY'));

  @override
  void initState() {
    super.initState();
    _loadImage();
  }

  void _loadImage() {
    final api = ref.read(apiServiceProvider);
    _future = api.getImage(widget.pathSegments);
  }

  Future<void> _refresh() async {
    await cipher.deleteEncryptedImage(widget.pathSegments.join('/'));
    setState(() => _loadImage());
  }

  @override
  Widget build(BuildContext context) {
    return FutureBuilder<CachedImageResult>(
      future: _future,
      builder: (context, snapshot) {
        if (snapshot.connectionState == ConnectionState.waiting) {
          return widget.placeholder ??
              JahatSkeleton(
                width: widget.width,
                height: widget.height,
                borderRadius: widget.borderRadius,
              );
        }
        if (snapshot.hasError) {
          return Center(
            child:
                widget.errorWidget ??
                Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const Icon(
                      Icons.error_outline,
                      color: Colors.red,
                      size: 32,
                    ),
                    const SizedBox(height: 4),
                    Text(
                      'خطا در بارگذاری تصویر',
                      style: const TextStyle(fontSize: 12, color: Colors.red),
                    ),
                    const SizedBox(height: 4),
                    TextButton.icon(
                      onPressed: _refresh,
                      icon: const Icon(Icons.refresh, size: 16),
                      label: const Text(
                        'تلاش مجدد',
                        style: TextStyle(fontSize: 12),
                      ),
                    ),
                  ],
                ),
          );
        }
        final result = snapshot.data!;
        return Image.memory(
          color: widget.color,
          colorBlendMode: widget.colorBlendMode,
          result.bytes,
          width: widget.width,
          height: widget.height,
          fit: widget.fit,
        );
      },
    );
  }
}

class CachedImageResult {
  final Uint8List bytes;
  final String contentType;

  const CachedImageResult({required this.bytes, required this.contentType});
}
