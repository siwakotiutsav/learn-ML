import 'package:material_ui/material_ui.dart';

class AppTheme {
  const AppTheme._();

  static const Color accentIndigo = Color(0xFF6366F1);
  static const Color accentCyan = Color(0xFF22D3EE);
  static const Color accentEmerald = Color(0xFF10B981);
  static const Color accentAmber = Color(0xFFF59E0B);
  static const Color accentRose = Color(0xFFF43F5E);

  static ThemeData get darkTheme {
    const surfaceBg = Color(0xFF0B1020);
    const cardBg = Color(0xFF131B2E);
    const elevatedBg = Color(0xFF1B2540);
    const borderCol = Color(0xFF263354);

    final scheme = ColorScheme.fromSeed(
      seedColor: accentIndigo,
      brightness: Brightness.dark,
      surface: surfaceBg,
      primary: const Color(0xFF818CF8),
      secondary: accentCyan,
      tertiary: accentEmerald,
      error: accentRose,
    );

    return ThemeData(
      useMaterial3: true,
      brightness: Brightness.dark,
      colorScheme: scheme,
      scaffoldBackgroundColor: surfaceBg,
      cardTheme: CardThemeData(
        color: cardBg,
        elevation: 0,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(14),
          side: const BorderSide(color: borderCol, width: 1),
        ),
        margin: EdgeInsets.zero,
      ),
      appBarTheme: const AppBarTheme(
        backgroundColor: surfaceBg,
        foregroundColor: Color(0xFFF1F5F9),
        elevation: 0,
        scrolledUnderElevation: 0,
        centerTitle: false,
      ),
      dividerTheme: const DividerThemeData(color: borderCol, thickness: 1),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: elevatedBg,
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: borderCol),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: borderCol),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: accentCyan, width: 1.5),
        ),
      ),
      navigationBarTheme: const NavigationBarThemeData(
        backgroundColor: Color(0xFF0F1629),
        indicatorColor: Color(0xFF233056),
        height: 68,
      ),
      chipTheme: ChipThemeData(
        backgroundColor: elevatedBg,
        side: const BorderSide(color: borderCol),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
      ),
    );
  }

  static ThemeData get lightTheme {
    const surfaceBg = Color(0xFFF8FAFC);
    const cardBg = Color(0xFFFFFFFF);
    const borderCol = Color(0xFFE2E8F0);

    final scheme = ColorScheme.fromSeed(
      seedColor: accentIndigo,
      brightness: Brightness.light,
      surface: surfaceBg,
      primary: const Color(0xFF4F46E5),
      secondary: const Color(0xFF0891B2),
      tertiary: const Color(0xFF059669),
      error: const Color(0xFFE11D48),
    );

    return ThemeData(
      useMaterial3: true,
      brightness: Brightness.light,
      colorScheme: scheme,
      scaffoldBackgroundColor: surfaceBg,
      cardTheme: CardThemeData(
        color: cardBg,
        elevation: 0,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(14),
          side: const BorderSide(color: borderCol, width: 1),
        ),
        margin: EdgeInsets.zero,
      ),
      appBarTheme: const AppBarTheme(
        backgroundColor: surfaceBg,
        foregroundColor: Color(0xFF0F172A),
        elevation: 0,
        scrolledUnderElevation: 0,
        centerTitle: false,
      ),
      dividerTheme: const DividerThemeData(color: borderCol, thickness: 1),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: const Color(0xFFF1F5F9),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: borderCol),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: borderCol),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: const BorderSide(color: accentIndigo, width: 1.5),
        ),
      ),
    );
  }

  static Color masteryColor(double score) {
    if (score >= 80) return accentEmerald;
    if (score >= 55) return accentCyan;
    if (score >= 25) return accentAmber;
    if (score > 0) return accentRose;
    return const Color(0xFF64748B);
  }
}
