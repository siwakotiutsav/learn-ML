import 'package:audioplayers/audioplayers.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';

/// Lightweight 100% offline UI sound effect service backed by tiny bundled
/// synthesized WAV files under `assets/sounds/`. Zero external URLs or network.
class SoundService {
  SoundService({this.enabled = true, this.headlessMode = false});

  bool enabled;
  final bool headlessMode;
  AudioPlayer? _player;

  void setEnabled(bool value) {
    enabled = value;
  }

  AudioPlayer _getPlayer() {
    _player ??= AudioPlayer()..setReleaseMode(ReleaseMode.stop);
    return _player!;
  }

  Future<void> _playAsset(String assetPath, {double volume = 0.7}) async {
    if (!enabled || headlessMode) return;
    try {
      final player = _getPlayer();
      await player.stop();
      await player.setVolume(volume);
      await player.play(AssetSource(assetPath));
    } catch (e) {
      // Gracefully no-op in headless widget tests or devices without audio sink
      if (kDebugMode) {
        // Ignore silent fallback in tests
      }
    }
  }

  Future<void> playTap() async {
    if (!headlessMode) {
      HapticFeedback.lightImpact();
    }
    await _playAsset('sounds/tap.wav', volume: 0.45);
  }

  Future<void> playCorrect() async {
    if (!headlessMode) {
      HapticFeedback.mediumImpact();
    }
    await _playAsset('sounds/correct.wav', volume: 0.75);
  }

  Future<void> playWrong() async {
    if (!headlessMode) {
      HapticFeedback.heavyImpact();
    }
    await _playAsset('sounds/wrong.wav', volume: 0.65);
  }

  Future<void> playCelebrate() async {
    if (!headlessMode) {
      HapticFeedback.mediumImpact();
    }
    await _playAsset('sounds/celebrate.wav', volume: 0.85);
  }

  Future<void> dispose() async {
    try {
      await _player?.dispose();
    } catch (_) {}
    _player = null;
  }
}
