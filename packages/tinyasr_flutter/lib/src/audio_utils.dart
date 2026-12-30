import 'dart:typed_data';

/// Expected sample rate (Hz) for TinyASR and TinyLID audio input.
const int tinyAsrSampleRate = 16000;

/// Converts signed 16-bit PCM samples into normalized mono `Float32List`
/// values in `[-1.0, 1.0]`.
Float32List pcm16ToFloat32(Int16List samples) {
  final out = Float32List(samples.length);
  for (var i = 0; i < samples.length; i++) {
    final normalized = samples[i] / 32768.0;
    if (normalized < -1.0) {
      out[i] = -1.0;
    } else if (normalized > 1.0) {
      out[i] = 1.0;
    } else {
      out[i] = normalized;
    }
  }
  return out;
}

/// Decodes little-endian signed 16-bit PCM bytes into an [Int16List].
///
/// Any trailing odd byte is ignored so partial streaming chunks do not throw.
Int16List pcm16BytesToInt16(Uint8List bytes) {
  final sampleCount = bytes.length ~/ 2;
  if (sampleCount == 0) return Int16List(0);

  final data = ByteData.sublistView(bytes);
  final out = Int16List(sampleCount);
  for (var i = 0; i < sampleCount; i++) {
    out[i] = data.getInt16(i * 2, Endian.little);
  }
  return out;
}

/// Decodes little-endian signed 16-bit PCM bytes directly into normalized
/// `Float32List` samples in `[-1.0, 1.0]`.
Float32List pcm16BytesToFloat32(Uint8List bytes) =>
    pcm16ToFloat32(pcm16BytesToInt16(bytes));

/// Parsed PCM16 WAV container metadata and mono audio samples.
class WavAudio {
  const WavAudio({
    required this.sampleRate,
    required this.channels,
    required this.samples,
  });

  final int sampleRate;
  final int channels;
  final Int16List samples;
}

/// Parses a RIFF/WAVE PCM16 buffer into [WavAudio].
///
/// Multi-channel PCM16 audio is downmixed to mono by averaging channels.
/// Throws [FormatException] if the buffer is not a valid PCM16 WAV file.
WavAudio parsePcm16Wav(Uint8List bytes) {
  if (bytes.length < 44) {
    throw const FormatException('WAV data too short (< 44 bytes).');
  }
  final data = ByteData.sublistView(bytes);
  final riff = String.fromCharCodes(bytes.sublist(0, 4));
  final wave = String.fromCharCodes(bytes.sublist(8, 12));
  if (riff != 'RIFF' || wave != 'WAVE') {
    throw const FormatException('Invalid WAV header: expected RIFF/WAVE.');
  }

  int? audioFormat;
  int? channels;
  int? sampleRate;
  int? bitsPerSample;
  int? dataOffset;
  int? dataSize;

  var offset = 12;
  while (offset + 8 <= bytes.length) {
    final chunkId = String.fromCharCodes(bytes.sublist(offset, offset + 4));
    final chunkSize = data.getUint32(offset + 4, Endian.little);
    final payloadStart = offset + 8;

    if (chunkId == 'fmt ') {
      if (chunkSize < 16 || payloadStart + 16 > bytes.length) {
        throw const FormatException('Malformed WAV fmt chunk.');
      }
      audioFormat = data.getUint16(payloadStart, Endian.little);
      channels = data.getUint16(payloadStart + 2, Endian.little);
      sampleRate = data.getUint32(payloadStart + 4, Endian.little);
      bitsPerSample = data.getUint16(payloadStart + 14, Endian.little);
    } else if (chunkId == 'data') {
      dataOffset = payloadStart;
      dataSize = chunkSize;
      break;
    }

    // Chunks are word-aligned (padded to even byte boundary).
    offset = payloadStart + chunkSize + (chunkSize.isOdd ? 1 : 0);
  }

  if (audioFormat != 1 || bitsPerSample != 16) {
    throw FormatException(
      'Unsupported WAV format: format=$audioFormat, bitsPerSample=$bitsPerSample (expected PCM16).',
    );
  }
  if (channels == null || channels < 1 || sampleRate == null || sampleRate < 1) {
    throw const FormatException('Invalid WAV channel count or sample rate.');
  }
  if (dataOffset == null || dataSize == null) {
    throw const FormatException('WAV file is missing a data chunk.');
  }

  final available = bytes.length - dataOffset;
  final effectiveSize = dataSize <= available ? dataSize : available;
  final rawSamples =
      pcm16BytesToInt16(Uint8List.sublistView(bytes, dataOffset, dataOffset + effectiveSize));

  if (channels == 1) {
    return WavAudio(
      sampleRate: sampleRate,
      channels: 1,
      samples: rawSamples,
    );
  }

  final frameCount = rawSamples.length ~/ channels;
  final mono = Int16List(frameCount);
  for (var f = 0; f < frameCount; f++) {
    var sum = 0;
    final base = f * channels;
    for (var c = 0; c < channels; c++) {
      sum += rawSamples[base + c];
    }
    mono[f] = (sum ~/ channels).clamp(-32768, 32767);
  }

  return WavAudio(
    sampleRate: sampleRate,
    channels: channels,
    samples: mono,
  );
}
