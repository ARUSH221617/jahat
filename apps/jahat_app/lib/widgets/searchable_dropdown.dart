import 'package:material_ui/material_ui.dart';

class SearchableDropdown<T> extends StatelessWidget {
  const SearchableDropdown({
    super.key,
    required this.label,
    required this.items,
    required this.itemLabel,
    required this.selectedItem,
    required this.onChanged,
    this.validator,
    this.hint,
    this.prefixIcon,
  });

  /// نام فیلد (مثلاً 'استان' یا 'شهر')
  final String label;

  final Icon? prefixIcon;

  /// لیست تمام آیتم‌ها
  final List<T> items;

  /// تابعی که برای هر آیتم متن نمایش را برمی‌گرداند
  final String Function(T) itemLabel;

  /// آیتم انتخاب‌شده (null اگر هنوز انتخابی نشده)
  final T? selectedItem;

  /// فراخوانی هنگام انتخاب یک مقدار جدید
  final ValueChanged<T?> onChanged;

  /// اعتبارسنجی فرم (اختیاری)
  final FormFieldValidator<T>? validator;

  /// متن راهنما هنگام خالی بودن لیست (اختیاری)
  final String? hint;

  @override
  Widget build(BuildContext context) {
    return FormField<T>(
      validator: validator,
      initialValue: selectedItem,
      builder: (state) {
        return InkWell(
          onTap: () async {
            final result = await showDialog<T>(
              context: context,
              builder: (_) => _SearchDialog<T>(
                title: label,
                items: items,
                itemLabel: itemLabel,
                selectedItem: selectedItem,
                hint: hint,
              ),
            );
            if (result != null) {
              onChanged(result);
              state.didChange(result);
            }
          },
          child: InputDecorator(
            decoration: InputDecoration(
              labelText: label,
              prefixIcon: prefixIcon,
              errorText: state.errorText,
              border: const OutlineInputBorder(
                borderRadius: BorderRadius.all(Radius.circular(12)),
              ),
            ),
            child: Row(
              children: [
                Text(
                  selectedItem != null ? itemLabel(selectedItem as T) : '',
                  style: const TextStyle(fontSize: 16),
                ),
                Spacer(),
                Column(
                  spacing: 0,
                  children: [
                    Icon(Icons.keyboard_arrow_up_rounded, size: 12),
                    Icon(Icons.keyboard_arrow_down_rounded, size: 12),
                  ],
                ),
              ],
            ),
          ),
        );
      },
    );
  }
}

/// دیالۆگی که داخل آن جعبهٔ جستجو و لیست فیلتر شده نمایش داده می‌شود
class _SearchDialog<T> extends StatefulWidget {
  const _SearchDialog({
    super.key,
    required this.title,
    required this.items,
    required this.itemLabel,
    this.selectedItem,
    this.hint,
  });

  final String title;
  final List<T> items;
  final String Function(T) itemLabel;
  final T? selectedItem;
  final String? hint;

  @override
  State<_SearchDialog<T>> createState() => _SearchDialogState<T>();
}

class _SearchDialogState<T> extends State<_SearchDialog<T>> {
  late List<T> _filtered;
  String _query = '';

  @override
  void initState() {
    super.initState();
    _filtered = widget.items;
  }

  void _onSearch(String txt) {
    setState(() {
      _query = txt;
      _filtered = widget.items
          .where(
            (e) => widget
                .itemLabel(e)
                .toLowerCase()
                .contains(_query.toLowerCase()),
          )
          .toList();
    });
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: Text(
        widget.title,
        style: const TextStyle(fontFamily: 'IRANYekan'),
      ),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          // ---------- جعبهٔ جستجو ----------
          TextField(
            decoration: InputDecoration(
              hintText: 'جستجو …',
              prefixIcon: const Icon(Icons.search),
              border: const OutlineInputBorder(),
            ),
            onChanged: _onSearch,
          ),
          const SizedBox(height: 12),
          // ---------- لیست ----------
          Expanded(
            child: _filtered.isEmpty
                ? Center(
                    child: Text(
                      widget.hint ?? 'موردی یافت نشد',
                      style: const TextStyle(color: Colors.grey),
                    ),
                  )
                : ListView.builder(
                    shrinkWrap: true,
                    itemCount: _filtered.length,
                    itemBuilder: (_, i) {
                      final item = _filtered[i];
                      final isSelected = item == widget.selectedItem;
                      return ListTile(
                        title: Text(widget.itemLabel(item)),
                        trailing: isSelected ? const Icon(Icons.check) : null,
                        onTap: () => Navigator.of(context).pop(item),
                      );
                    },
                  ),
          ),
        ],
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(context).pop(),
          child: const Text('انصراف'),
        ),
      ],
    );
  }
}
