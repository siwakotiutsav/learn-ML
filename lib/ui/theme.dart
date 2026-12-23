import 'package:material_ui/material_ui.dart';

/// Warm, joyful Duolingo-inspired v3.0.0 theme system for both Light mode and
/// rich Deep Navy/Slate Dark mode:
///  - Primary: Vibrant Emerald Green (#22C55E) with #16A34A 3D bottom shadow
///  - Unit Accent Cycle: Emerald (#22C55E), Electric Sky Blue (#0EA5E9),
///    Playful Purple (#8B5CF6), Warm Amber/Gold (#F59E0B), Teal (#14B8A6)
///  - Mistakes: Coral Red (#EF4444)
///  - Generous 20-24px rounded surfaces and bold friendly typography.
class AppTheme {
  const AppTheme._();

  static const Color primaryEmerald = Color(0xFF22C55E);
  static const Color primaryEmeraldShadow = Color(0xFF16A34A);
  static const Color accentEmerald = Color(0xFF22C55E);
  static const Color accentSky = Color(0xFF0EA5E9);
  static const Color accentCyan = Color(0xFF38BDF8);
  static const Color accentPurple = Color(0xFF8B5CF6);
  static const Color accentIndigo = Color(0xFF8B5CF6);
  static const Color accentAmber = Color(0xFFF59E0B);
  static const Color accentTeal = Color(0xFF14B8A6);
  static const Color accentRose = Color(0xFFEF4444); // Coral Red for mistakes

  static const List<Color> unitPalette = [
    primaryEmerald,
    accentSky,
    accentPurple,
    accentAmber,
    accentTeal,
  ];

  static Color unitColorFor(int moduleNumber) =>
      unitPalette[(moduleNumber - 1) % unitPalette.length];

  static TextTheme _buildRoundedTypography(TextTheme base, Color onSurface) {
    return base.copyWith(
      headlineMedium: base.headlineMedium?.copyWith(
        fontWeight: FontWeight.w900,
        letterSpacing: -0.4,
        color: onSurface,
      ),
      headlineSmall: base.headlineSmall?.copyWith(
        fontWeight: FontWeight.w900,
        letterSpacing: -0.3,
        color: onSurface,
      ),
      titleLarge: base.titleLarge?.copyWith(
        fontWeight: FontWeight.w800,
        letterSpacing: -0.2,
        color: onSurface,
      ),
      titleMedium: base.titleMedium?.copyWith(
        fontWeight: FontWeight.w800,
        color: onSurface,
      ),
      titleSmall: base.titleSmall?.copyWith(
        fontWeight: FontWeight.w700,
        color: onSurface,
      ),
      bodyLarge: base.bodyLarge?.copyWith(
        height: 1.5,
        color: onSurface,
      ),
      bodyMedium: base.bodyMedium?.copyWith(
        height: 1.45,
        color: onSurface,
      ),
    );
  }

  static ThemeData get darkTheme {
    const surfaceBg = Color(0xFF0F172A); // Rich Deep Navy/Slate
    const cardBg = Color(0xFF162238);
    const elevatedBg = Color(0xFF1E2D4A);
    const borderCol = Color(0xFF2B3D60);
    const onSurface = Color(0xFFF8FAFC);

    final scheme = ColorScheme.fromSeed(
      seedColor: primaryEmerald,
      brightness: Brightness.dark,
      surface: surfaceBg,
      primary: primaryEmerald,
      secondary: accentSky,
      tertiary: accentAmber,
      error: accentRose,
    );

    final base = ThemeData(
      useMaterial3: true,
      brightness: Brightness.dark,
      colorScheme: scheme,
    );

    return base.copyWith(
      scaffoldBackgroundColor: surfaceBg,
      textTheme: _buildRoundedTypography(base.textTheme, onSurface),
      cardTheme: CardThemeData(
        color: cardBg,
        elevation: 0,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(22),
          side: const BorderSide(color: borderCol, width: 1.6),
        ),
        margin: EdgeInsets.zero,
      ),
      appBarTheme: const AppBarTheme(
        backgroundColor: surfaceBg,
        foregroundColor: onSurface,
        elevation: 0,
        scrolledUnderElevation: 0,
        centerTitle: false,
      ),
      dividerTheme: const DividerThemeData(color: borderCol, thickness: 1.2),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: elevatedBg,
        contentPadding:
            const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(16),
          borderSide: const BorderSide(color: borderCol, width: 1.5),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(16),
          borderSide: const BorderSide(color: borderCol, width: 1.5),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(16),
          borderSide: const BorderSide(color: accentSky, width: 2),
        ),
      ),
      navigationBarTheme: NavigationBarThemeData(
        backgroundColor: const Color(0xFF111C31),
        indicatorColor: primaryEmerald.withValues(alpha: 0.22),
        height: 70,
        labelTextStyle: WidgetStateProperty.all(
          const TextStyle(fontWeight: FontWeight.w800, fontSize: 12),
        ),
      ),
      chipTheme: ChipThemeData(
        backgroundColor: elevatedBg,
        side: const BorderSide(color: borderCol, width: 1.4),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
        labelStyle: const TextStyle(fontWeight: FontWeight.w700),
      ),
    );
  }

  static ThemeData get lightTheme {
    const surfaceBg = Color(0xFFF4F8F6); // Warm airy Duolingo-style canvas
    const cardBg = Color(0xFFFFFFFF);
    const borderCol = Color(0xFFDCE5E0);
    const onSurface = Color(0xFF0F172A);

    final scheme = ColorScheme.fromSeed(
      seedColor: primaryEmerald,
      brightness: Brightness.light,
      surface: surfaceBg,
      primary: primaryEmeraldShadow,
      secondary: accentSky,
      tertiary: accentAmber,
      error: accentRose,
    );

    final base = ThemeData(
      useMaterial3: true,
      brightness: Brightness.light,
      colorScheme: scheme,
    );

    return base.copyWith(
      scaffoldBackgroundColor: surfaceBg,
      textTheme: _buildRoundedTypography(base.textTheme, onSurface),
      cardTheme: CardThemeData(
        color: cardBg,
        elevation: 0,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(22),
          side: const BorderSide(color: borderCol, width: 1.6),
        ),
        margin: EdgeInsets.zero,
      ),
      appBarTheme: const AppBarTheme(
        backgroundColor: surfaceBg,
        foregroundColor: onSurface,
        elevation: 0,
        scrolledUnderElevation: 0,
        centerTitle: false,
      ),
      dividerTheme: const DividerThemeData(color: borderCol, thickness: 1.2),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: const Color(0xFFEDF3F0),
        contentPadding:
            const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(16),
          borderSide: const BorderSide(color: borderCol, width: 1.5),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(16),
          borderSide: const BorderSide(color: borderCol, width: 1.5),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(16),
          borderSide: const BorderSide(color: primaryEmerald, width: 2),
        ),
      ),
      navigationBarTheme: NavigationBarThemeData(
        backgroundColor: Colors.white,
        indicatorColor: primaryEmerald.withValues(alpha: 0.18),
        height: 70,
        labelTextStyle: WidgetStateProperty.all(
          const TextStyle(fontWeight: FontWeight.w800, fontSize: 12),
        ),
      ),
      chipTheme: ChipThemeData(
        backgroundColor: Colors.white,
        side: const BorderSide(color: borderCol, width: 1.4),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
        labelStyle: const TextStyle(fontWeight: FontWeight.w700),
      ),
    );
  }

  static Color masteryColor(double score) {
    if (score >= 80) return primaryEmerald;
    if (score >= 55) return accentSky;
    if (score >= 25) return accentAmber;
    if (score > 0) return accentRose;
    return const Color(0xFF64748B);
  }
}
