import 'package:material_ui/material_ui.dart';

/// Predefined interactive suggestion chip prompts for the AI chat.
class ChatSuggestionsBox extends StatelessWidget {
  final ValueChanged<String> onSuggestionSelected;

  const ChatSuggestionsBox({super.key, required this.onSuggestionSelected});

  static const List<Map<String, dynamic>> defaultSuggestions = [
    {
      'icon': Icons.card_travel_rounded,
      'label': 'فلش کارت',
      'prompt': '4 تا فلش کارت در مورد افعال to be برام درست کن',
    },
    {
      'icon': Icons.transcribe_rounded,
      'label': 'ترجمه متن',
      'prompt': 'این جمله رو به انگلیسی ترجمه کن: «من دیروز به پارک رفتم.»',
    },
    {
      'icon': Icons.supervised_user_circle_rounded,
      'label': 'تمرین فروشگاه',
      'prompt': 'یه دیالوگ خرید لباس بین مشتری و فروشنده در فروشگاه طراحی کن',
    },
    {
      'icon': Icons.school_rounded,
      'label': 'تست آموزشی',
      'prompt': '5 تا سوال تستی در مورد انقلاب مشروطه ایران با گزینه‌های چهارگزینه‌ای بساز',
    },
    {
      'icon': Icons.book_rounded,
      'label': 'خلاصه کتاب',
      'prompt': 'خلاصه‌ای از کتاب «چهار مینی‌مار» اثر علی‌محمد افشاری بده',
    },
    {
      'icon': Icons.chat_rounded,
      'label': 'گفتگوی آموزشی',
      'prompt':
          'با من دربارهٔ تغییرات آب‌وهوایی گپ بزن، انگار یه معلم دلسوز هستی',
    },
    {
      'icon': Icons.analytics_rounded,
      'label': 'تحلیل متن',
      'prompt': 'این پاراگراف رو از نظر ساختار و دستور زبان تحلیل کن: «اگر من می‌دانستم، دیگر این کار را نمی‌کردم.»',
    },
    {
      'icon': Icons.question_answer_rounded,
      'label': 'پرسش و پاسخ',
      'prompt': 'تفاوت بین هوش مصنوعی ضعیف و هوش مصنوعی قوی چیه؟',
    },
    {
      'icon': Icons.edit_rounded,
      'label': 'ویرایش متن',
      'prompt': 'این متن رو ویرایش کن تا روان‌تر و حرفه‌ای‌تر بشه: «من خیلی دوست دارم کتاب بخونم ولی وقت ندارم.»',
    },
    {
      'icon': Icons.language_rounded,
      'label': 'یادگیری زبان',
      'prompt': 'یه تمرین مکالمه‌ای ساده انگلیسی برای سطح مبتدی دربارهٔ معرفی خودت بساز',
    },
  ];

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      height: 108,
      child: SingleChildScrollView(
        scrollDirection: Axis.horizontal,
        child: Row(
          children: defaultSuggestions.map<Widget>((sugg) {
            return Padding(
              padding: const EdgeInsets.only(right: 12.0, bottom: 8, top: 8),
              child: GestureDetector(
                onTap: () => onSuggestionSelected(sugg['prompt'].toString()),
                child: Container(
                  width: 120,
                  padding: const EdgeInsets.symmetric(vertical: 8),
                  decoration: BoxDecoration(
                    color: Theme.of(context).colorScheme.surfaceContainer,
                    borderRadius: BorderRadius.circular(16),
                    boxShadow: [
                      BoxShadow(
                        color: Colors.black.withValues(alpha: 0.18),
                        blurRadius: 4,
                        offset: const Offset(0, 2),
                      ),
                    ],
                  ),
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Icon(
                        sugg['icon'] as IconData,
                        size: 26,
                        color: Theme.of(context).colorScheme.onSurface,
                      ),
                      const SizedBox(height: 4),
                      Text(
                        sugg['label'].toString(),
                        textAlign: TextAlign.center,
                        style: TextStyle(
                          fontSize: 12,
                          color: Theme.of(context).colorScheme.onSurface,
                          fontFamily: 'IRANYekan',
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            );
          }).toList(),
        ),
      ),
    );
  }
}
