import 'package:flutter/material.dart';
import 'package:jahat/config/theme/app_dimensions.dart';
import 'package:jahat/widgets/atoms/jahat_skeleton.dart';

/// Standard layout-matched skeleton loading state (§6.3: never a bare spinner).
class LoadingState extends StatelessWidget {
  final int itemCount;
  final double itemHeight;

  const LoadingState({
    super.key,
    this.itemCount = 4,
    this.itemHeight = 80.0,
  });

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.all(AppDimensions.space16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const JahatSkeleton.circle(size: 48),
              const SizedBox(width: AppDimensions.space12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: const [
                    JahatSkeleton(width: 140, height: 16),
                    SizedBox(height: AppDimensions.space8),
                    JahatSkeleton(width: 90, height: 12),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: AppDimensions.space24),
          const JahatSkeleton(width: double.infinity, height: 28),
          const SizedBox(height: AppDimensions.space16),
          Expanded(
            child: ListView.separated(
              physics: const NeverScrollableScrollPhysics(),
              itemCount: itemCount,
              separatorBuilder: (_, __) => const SizedBox(height: AppDimensions.space12),
              itemBuilder: (_, __) => JahatSkeleton(
                width: double.infinity,
                height: itemHeight,
                borderRadius: BorderRadius.circular(AppDimensions.radiusLg),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
