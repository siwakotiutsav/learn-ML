import 'dart:convert';
import 'dart:io';

import 'package:file_selector/file_selector.dart';
import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';
import 'package:path/path.dart' as p;
import 'package:path_provider/path_provider.dart';

import '../../engine/backup_service.dart';
import '../../services/update_service.dart';
import '../../state/app_controller.dart';
import '../theme.dart';

class SettingsScreen extends StatefulWidget {
  const SettingsScreen({super.key, required this.controller});

  final AppController controller;

  @override
  State<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends State<SettingsScreen> {
  String? _statusMessage;
  bool _statusIsError = false;

  // Manual GitHub Releases Update Checker state (zero automatic calls!)
  late TextEditingController _patController;
  bool _obscurePat = true;
  bool _checkingUpdates = false;
  UpdateCheckResult? _updateResult;
  bool _downloadingUpdate = false;
  double _downloadProgress = 0.0;
  String? _downloadStatusText;

  @override
  void initState() {
    super.initState();
    _patController = TextEditingController(text: widget.controller.githubPat);
  }

  @override
  void dispose() {
    _patController.dispose();
    super.dispose();
  }

  void _setStatus(String msg, {bool isError = false}) {
    setState(() {
      _statusMessage = msg;
      _statusIsError = isError;
    });
  }

  Future<void> _checkForUpdates() async {
    widget.controller.sound.playTap();
    setState(() {
      _checkingUpdates = true;
      _downloadStatusText = null;
    });

    final token = _patController.text.trim();
    if (token != widget.controller.githubPat) {
      await widget.controller.setGithubPat(token);
    }

    final result = await UpdateService.checkForUpdates(
      githubPat: token.isEmpty ? null : token,
    );

    if (!mounted) return;
    setState(() {
      _checkingUpdates = false;
      _updateResult = result;
    });
  }

  Future<void> _downloadAndInstallUpdate() async {
    final res = _updateResult;
    final asset = res?.matchingAsset;
    if (res == null) return;

    widget.controller.sound.playTap();
    if (asset == null) {
      if (res.releaseUrl != null) {
        await UpdateService.launchExternalUrl(res.releaseUrl!);
      }
      return;
    }

    setState(() {
      _downloadingUpdate = true;
      _downloadProgress = 0.0;
      _downloadStatusText = 'Downloading ${asset.name}...';
    });

    try {
      final token = _patController.text.trim();
      final savedPath = await UpdateService.downloadReleaseAsset(
        asset: asset,
        githubPat: token.isEmpty ? null : token,
        onProgress: (frac, received, total) {
          if (!mounted) return;
          final recMb = (received / (1024 * 1024)).toStringAsFixed(1);
          final totMb = total > 0
              ? (total / (1024 * 1024)).toStringAsFixed(1)
              : '?';
          setState(() {
            _downloadProgress = frac;
            _downloadStatusText = 'Downloading ${asset.name} ($recMb / $totMb MB)';
          });
        },
      );

      if (!mounted) return;
      setState(() {
        _downloadingUpdate = false;
        _downloadProgress = 1.0;
        _downloadStatusText = 'Downloaded to $savedPath — opening installer...';
      });

      await UpdateService.openDownloadedUpdate(
        savedPath,
        fallbackUrl: res.releaseUrl,
      );
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _downloadingUpdate = false;
        _downloadStatusText =
            'Direct download failed ($e). Tap "Open Release Page" to download in browser.';
      });
    }
  }

  Future<void> _exportToFile() async {
    try {
      final jsonStr = await widget.controller.exportProgressJson();
      final bundle = BackupService.decodeAndVerify(jsonStr);
      final fileName =
          'ml_mastery_backup_${DateTime.now().toIso8601String().substring(0, 10)}.json';

      String? savedPath;
      try {
        final location = await getSaveLocation(
          suggestedName: fileName,
          acceptedTypeGroups: const [
            XTypeGroup(label: 'JSON Backup', extensions: ['json']),
          ],
        );
        if (location != null) {
          final file = File(location.path);
          await file.writeAsString(jsonStr, encoding: utf8);
          savedPath = location.path;
        }
      } catch (_) {
        final dir = await getApplicationDocumentsDirectory();
        final outFile = File(p.join(dir.path, fileName));
        await outFile.writeAsString(jsonStr, encoding: utf8);
        savedPath = outFile.path;
      }

      if (savedPath != null) {
        _setStatus(
          'Exported SHA-256 verified backup to:\n$savedPath\nSHA-256: ${bundle.sha256Hex.substring(0, 16)}...',
        );
      }
    } catch (e) {
      _setStatus('Export failed: $e', isError: true);
    }
  }

  Future<void> _copyBackupJson() async {
    final jsonStr = await widget.controller.exportProgressJson();
    final bundle = BackupService.decodeAndVerify(jsonStr);
    await Clipboard.setData(ClipboardData(text: jsonStr));
    _setStatus(
      'Copied full SHA-256 verified backup JSON to clipboard.\nSHA-256: ${bundle.sha256Hex.substring(0, 20)}...',
    );
  }

  Future<void> _importFromFile() async {
    try {
      final file = await openFile(
        acceptedTypeGroups: const [
          XTypeGroup(label: 'JSON Backup', extensions: ['json']),
        ],
      );
      if (file == null) return;
      final raw = await file.readAsString();
      final bundle = await widget.controller.importProgressJson(raw);
      _setStatus(
        'Verified SHA-256 (${bundle.sha256Hex.substring(0, 16)}...) and restored progress from ${file.name}!',
      );
    } on BackupVerificationException catch (e) {
      _setStatus('Integrity check rejected file: ${e.message}', isError: true);
    } catch (e) {
      _setStatus('Import failed: $e', isError: true);
    }
  }

  Future<void> _importFromPasteDialog() async {
    final ctrl = TextEditingController();
    final pasted = await showDialog<String>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Paste Verified Backup JSON'),
        content: SizedBox(
          width: 480,
          child: TextField(
            controller: ctrl,
            maxLines: 10,
            decoration: const InputDecoration(
              hintText: 'Paste exported .json backup contents here...',
            ),
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () => Navigator.of(ctx).pop(ctrl.text),
            child: const Text('Verify SHA-256 & Restore'),
          ),
        ],
      ),
    );
    if (pasted == null || pasted.trim().isEmpty) return;
    try {
      final bundle = await widget.controller.importProgressJson(pasted);
      _setStatus(
        'SHA-256 verified (${bundle.sha256Hex.substring(0, 16)}...) and restored progress!',
      );
    } on BackupVerificationException catch (e) {
      _setStatus('Tampered or invalid backup: ${e.message}', isError: true);
    }
  }

  Future<void> _confirmReset() async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Reset All Local Progress?'),
        content: const Text(
          'This clears local SQLite progress, quiz history, SM-2 schedules, and personal notes. Export a backup first if you want to keep a copy.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(false),
            child: const Text('Cancel'),
          ),
          FilledButton(
            style: FilledButton.styleFrom(backgroundColor: AppTheme.accentRose),
            onPressed: () => Navigator.of(ctx).pop(true),
            child: const Text('Reset Everything'),
          ),
        ],
      ),
    );
    if (confirmed == true) {
      await widget.controller.resetAllProgress();
      _setStatus('Local progress reset cleanly.');
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final isDark = widget.controller.themeMode == ThemeMode.dark;
    final stats = widget.controller.sitemap.stats;

    return SingleChildScrollView(
      padding: const EdgeInsets.all(20),
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 760),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                'Settings & Offline Backup',
                style: theme.textTheme.headlineSmall
                    ?.copyWith(fontWeight: FontWeight.w800),
              ),
              const SizedBox(height: 16),

              // Privacy & 100% Offline Guarantee
              Card(
                color: AppTheme.accentEmerald.withValues(alpha: 0.1),
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Row(
                    children: [
                      const Icon(Icons.shield_outlined,
                          size: 28, color: AppTheme.accentEmerald),
                      const SizedBox(width: 14),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              '100% Offline-First • Zero Accounts • Zero Cloud',
                              style: theme.textTheme.titleSmall?.copyWith(
                                fontWeight: FontWeight.w800,
                                color: AppTheme.accentEmerald,
                              ),
                            ),
                            const SizedBox(height: 4),
                            Text(
                              'All ${stats.totalLeafLessons} lessons, LaTeX formulas, mini-games, SM-2 schedules, and notes live locally in SQLite. Zero automatic background network calls.',
                              style: theme.textTheme.bodySmall,
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 16),

              // Appearance, Sound Effects & Daily XP Goal
              Card(
                child: Column(
                  children: [
                    SwitchListTile(
                      secondary: Icon(
                        isDark
                            ? Icons.dark_mode_rounded
                            : Icons.light_mode_rounded,
                      ),
                      title: const Text('Dark Mode',
                          style: TextStyle(fontWeight: FontWeight.w700)),
                      subtitle: const Text(
                        'Distraction-free obsidian slate theme (saved locally in SQLite)',
                      ),
                      value: isDark,
                      onChanged: (v) => widget.controller
                          .setThemeMode(v ? ThemeMode.dark : ThemeMode.light),
                    ),
                    const Divider(height: 1),
                    SwitchListTile(
                      secondary: Icon(
                        widget.controller.soundEnabled
                            ? Icons.volume_up_rounded
                            : Icons.volume_off_rounded,
                      ),
                      title: const Text('Sound Effects',
                          style: TextStyle(fontWeight: FontWeight.w700)),
                      subtitle: const Text(
                        'Synthesized offline UI chimes, clicks, and celebration fanfare',
                      ),
                      value: widget.controller.soundEnabled,
                      onChanged: (v) => widget.controller.setSoundEnabled(v),
                    ),
                    const Divider(height: 1),
                    Padding(
                      padding: const EdgeInsets.fromLTRB(16, 12, 16, 14),
                      child: Row(
                        children: [
                          const Icon(Icons.flag_rounded),
                          const SizedBox(width: 14),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                const Text(
                                  'Daily XP Goal',
                                  style: TextStyle(fontWeight: FontWeight.w700),
                                ),
                                Text(
                                  'Today: ${widget.controller.dailyXpEarned} / ${widget.controller.dailyXpGoal} XP',
                                  style: theme.textTheme.bodySmall,
                                ),
                              ],
                            ),
                          ),
                          Wrap(
                            spacing: 6,
                            children: [
                              for (final goal in const [50, 100, 150, 200])
                                ChoiceChip(
                                  label: Text('$goal'),
                                  selected:
                                      widget.controller.dailyXpGoal == goal,
                                  onSelected: (_) =>
                                      widget.controller.setDailyXpGoal(goal),
                                ),
                            ],
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 16),

              // Manual App Updates (GitHub Releases — ONLY fetches when tapped!)
              _buildAppUpdatesCard(theme),
              const SizedBox(height: 16),

              // SHA-256 Verified Export / Import Progress
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(18),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Icon(Icons.verified_user_outlined,
                              color: theme.colorScheme.secondary),
                          const SizedBox(width: 8),
                          Expanded(
                            child: Text(
                              'Portable Progress Transfer (SHA-256 Verified)',
                              style: theme.textTheme.titleMedium
                                  ?.copyWith(fontWeight: FontWeight.w800),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 6),
                      Text(
                        'Move your mastery scores, quiz history, SM-2 review intervals, and personal notes between Windows PC, Android tablet, and Android phone without creating an account.',
                        style: theme.textTheme.bodySmall?.copyWith(height: 1.45),
                      ),
                      const SizedBox(height: 16),
                      Wrap(
                        spacing: 10,
                        runSpacing: 10,
                        children: [
                          FilledButton.icon(
                            onPressed: _exportToFile,
                            icon: const Icon(Icons.download_rounded),
                            label: const Text('Export Progress (.json)'),
                          ),
                          FilledButton.tonalIcon(
                            onPressed: _importFromFile,
                            icon: const Icon(Icons.upload_file_rounded),
                            label: const Text('Import Progress (.json)'),
                          ),
                          OutlinedButton.icon(
                            onPressed: _copyBackupJson,
                            icon: const Icon(Icons.copy_all_rounded),
                            label: const Text('Copy JSON'),
                          ),
                          OutlinedButton.icon(
                            onPressed: _importFromPasteDialog,
                            icon: const Icon(Icons.paste_rounded),
                            label: const Text('Paste JSON'),
                          ),
                        ],
                      ),
                      if (_statusMessage != null) ...[
                        const SizedBox(height: 14),
                        Container(
                          width: double.infinity,
                          padding: const EdgeInsets.all(12),
                          decoration: BoxDecoration(
                            color: (_statusIsError
                                    ? AppTheme.accentRose
                                    : AppTheme.accentEmerald)
                                .withValues(alpha: 0.12),
                            borderRadius: BorderRadius.circular(10),
                          ),
                          child: SelectableText(
                            _statusMessage!,
                            style: TextStyle(
                              fontSize: 12.5,
                              color: _statusIsError
                                  ? AppTheme.accentRose
                                  : AppTheme.accentEmerald,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                        ),
                      ],
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 16),

              // Bundle Info & Reset
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('Offline Bundle Info',
                          style: theme.textTheme.titleSmall
                              ?.copyWith(fontWeight: FontWeight.w700)),
                      const SizedBox(height: 6),
                      Text(
                        'App Version: v${UpdateService.currentVersion}\n'
                        'Curriculum: ${stats.moduleCount} Units • ${stats.totalLeafLessons} Offline Lessons\n'
                        'Total XP: ${widget.controller.totalXp} XP • Active SM-2 Cards: ${widget.controller.allCards.length}',
                        style: theme.textTheme.bodySmall?.copyWith(height: 1.5),
                      ),
                      const SizedBox(height: 12),
                      OutlinedButton.icon(
                        style: OutlinedButton.styleFrom(
                          foregroundColor: AppTheme.accentRose,
                        ),
                        onPressed: _confirmReset,
                        icon: const Icon(Icons.delete_forever_outlined),
                        label: const Text('Reset All Local Progress'),
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildAppUpdatesCard(ThemeData theme) {
    final res = _updateResult;
    final hasUpdate = res?.status == UpdateStatus.updateAvailable;
    final isUpToDate = res?.status == UpdateStatus.upToDate;

    return Card(
      child: Padding(
        padding: const EdgeInsets.all(18),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Icon(Icons.system_update_alt_rounded,
                    color: theme.colorScheme.secondary),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    'App Updates',
                    style: theme.textTheme.titleMedium
                        ?.copyWith(fontWeight: FontWeight.w800),
                  ),
                ),
                Container(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                  decoration: BoxDecoration(
                    color: theme.colorScheme.primary.withValues(alpha: 0.16),
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: Text(
                    'v${UpdateService.currentVersion}',
                    style: TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w800,
                      color: theme.colorScheme.primary,
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 6),
            Text(
              'Manual check against GitHub Releases (${UpdateService.repoOwner}/${UpdateService.repoName}). Never runs in the background.',
              style: theme.textTheme.bodySmall?.copyWith(height: 1.45),
            ),
            const SizedBox(height: 14),
            Wrap(
              spacing: 10,
              runSpacing: 10,
              children: [
                FilledButton.icon(
                  onPressed:
                      _checkingUpdates || _downloadingUpdate ? null : _checkForUpdates,
                  icon: _checkingUpdates
                      ? const SizedBox(
                          width: 16,
                          height: 16,
                          child: CircularProgressIndicator(strokeWidth: 2),
                        )
                      : const Icon(Icons.refresh_rounded),
                  label: Text(
                    _checkingUpdates ? 'Checking...' : 'Check for Updates',
                  ),
                ),
                if (hasUpdate)
                  FilledButton.tonalIcon(
                    onPressed: _downloadingUpdate
                        ? null
                        : _downloadAndInstallUpdate,
                    icon: const Icon(Icons.download_for_offline_rounded),
                    label: Text(
                      'Update / Download (${res!.latestTag})',
                    ),
                  ),
                if (hasUpdate && res?.releaseUrl != null)
                  OutlinedButton.icon(
                    onPressed: () =>
                        UpdateService.launchExternalUrl(res!.releaseUrl!),
                    icon: const Icon(Icons.open_in_new_rounded, size: 17),
                    label: const Text('Open Release Page'),
                  ),
              ],
            ),

            // Optional PAT field for private repository access
            const SizedBox(height: 14),
            ExpansionTile(
              tilePadding: EdgeInsets.zero,
              childrenPadding: const EdgeInsets.only(top: 6, bottom: 4),
              dense: true,
              title: Text(
                'Private Repo Access Token (Optional GitHub PAT)',
                style: theme.textTheme.bodySmall
                    ?.copyWith(fontWeight: FontWeight.w700),
              ),
              subtitle: Text(
                widget.controller.githubPat.isEmpty
                    ? 'Stored locally only (excluded from JSON backups)'
                    : 'Token saved locally (excluded from JSON backups)',
                style: theme.textTheme.bodySmall?.copyWith(fontSize: 11),
              ),
              children: [
                TextField(
                  controller: _patController,
                  obscureText: _obscurePat,
                  onSubmitted: (v) => widget.controller.setGithubPat(v),
                  decoration: InputDecoration(
                    isDense: true,
                    hintText: 'github_pat_... or ghp_...',
                    suffixIcon: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        IconButton(
                          tooltip: _obscurePat ? 'Show token' : 'Hide token',
                          icon: Icon(
                            _obscurePat
                                ? Icons.visibility_outlined
                                : Icons.visibility_off_outlined,
                            size: 18,
                          ),
                          onPressed: () =>
                              setState(() => _obscurePat = !_obscurePat),
                        ),
                        IconButton(
                          tooltip: 'Save token locally',
                          icon: const Icon(Icons.save_outlined, size: 18),
                          onPressed: () async {
                            await widget.controller
                                .setGithubPat(_patController.text);
                            if (!mounted) return;
                            ScaffoldMessenger.of(context).showSnackBar(
                              const SnackBar(
                                content: Text(
                                  'GitHub PAT saved locally in SQLite (excluded from backups).',
                                ),
                              ),
                            );
                          },
                        ),
                      ],
                    ),
                  ),
                ),
              ],
            ),

            // Update check result banner
            if (res != null) ...[
              const SizedBox(height: 12),
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: (isUpToDate
                          ? AppTheme.accentEmerald
                          : hasUpdate
                              ? AppTheme.accentCyan
                              : AppTheme.accentAmber)
                      .withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      res.message,
                      style: TextStyle(
                        fontSize: 13,
                        fontWeight: FontWeight.w700,
                        color: isUpToDate
                            ? AppTheme.accentEmerald
                            : hasUpdate
                                ? AppTheme.accentCyan
                                : AppTheme.accentAmber,
                      ),
                    ),
                    if (hasUpdate &&
                        res.releaseNotes != null &&
                        res.releaseNotes!.trim().isNotEmpty) ...[
                      const SizedBox(height: 8),
                      Text(
                        res.releaseNotes!.trim(),
                        maxLines: 6,
                        overflow: TextOverflow.ellipsis,
                        style: theme.textTheme.bodySmall?.copyWith(height: 1.4),
                      ),
                    ],
                  ],
                ),
              ),
            ],

            // Download progress bar
            if (_downloadingUpdate || _downloadStatusText != null) ...[
              const SizedBox(height: 12),
              if (_downloadingUpdate) ...[
                ClipRRect(
                  borderRadius: BorderRadius.circular(6),
                  child: LinearProgressIndicator(
                    value: _downloadProgress > 0 ? _downloadProgress : null,
                    minHeight: 8,
                  ),
                ),
                const SizedBox(height: 6),
              ],
              if (_downloadStatusText != null)
                Text(
                  _downloadStatusText!,
                  style: theme.textTheme.bodySmall
                      ?.copyWith(fontWeight: FontWeight.w600),
                ),
            ],
          ],
        ),
      ),
    );
  }
}
