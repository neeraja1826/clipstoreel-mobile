package expo.modules.mymodule

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.media.MediaCodec
import android.media.MediaCodecInfo
import android.media.MediaExtractor
import android.media.MediaMetadataRetriever
import android.media.MediaFormat
import android.media.MediaMuxer
import android.media.MediaCodecList
import android.net.Uri
import android.os.Build
import android.view.Surface
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import java.io.FileOutputStream
import java.io.RandomAccessFile
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.CancellationException
import java.util.concurrent.atomic.AtomicBoolean

class MyModuleModule : Module() {
    private data class VideoAudioSegment(
        val uri: String,
        val startTimeUs: Long,
        val endTimeUs: Long,
        val sourceStartTimeUs: Long,
        val sourceEndTimeUs: Long?,
    )

    private data class DecodedPcm(
        val sampleRate: Int,
        val channelCount: Int,
        val encoding: Int,
        val firstSampleTimeUs: Long,
        val file: File,
    )

    private data class PcmSource(
        val decoded: DecodedPcm,
        val file: RandomAccessFile,
        val sourceFrameCount: Long,
        val targetFrameCount: Long,
    )

    private data class EncodedVideo(
        val outputPath: String,
        val codec: String,
        val mimeType: String,
        val width: Int,
        val height: Int,
        val fps: Int,
        val bitrate: Int,
    )

    private data class VideoEncoderSelection(
        val name: String,
        val bitrate: Int,
    )

    private class EncoderCompatibilityException(
        message: String,
        cause: Throwable? = null,
    ) : Exception(message, cause)

    private class EncoderRuntimeException(
        message: String,
        cause: Throwable,
    ) : Exception(message, cause)

    private val activeExports = ConcurrentHashMap<String, AtomicBoolean>()
    private val videoFrameSessions =
        ConcurrentHashMap<String, VideoFrameSession>()

    private class VideoFrameSession(
        val retriever: MediaMetadataRetriever,
    ) {
        val lock = Any()
        var closed = false
    }

    override fun definition() = ModuleDefinition {
        Name("MyModule")

        Events("onExportProgress")

        AsyncFunction("testConnection") {
            "MyModule native connection successful"
        }

        AsyncFunction("openVideoFrameSession") { params: Map<String, Any?> ->
            val sourceUri = params["uri"] as? String
                ?: throw IllegalArgumentException("Video URI is required.")
            val retriever = createVideoFrameRetriever(sourceUri)
            val sessionId = java.util.UUID.randomUUID().toString()
            videoFrameSessions[sessionId] = VideoFrameSession(retriever)
            sessionId
        }

        AsyncFunction("extractVideoFrame") { params: Map<String, Any?> ->
            val sessionId = params["sessionId"] as? String
                ?: throw IllegalArgumentException("Video frame session is required.")
            val session = videoFrameSessions[sessionId]
                ?: throw IllegalStateException("Video frame session is unavailable.")
            val timeUs = (params["timeUs"] as? Number)?.toLong()
                ?: throw IllegalArgumentException("Video frame timestamp is required.")
            val outputPath = params["outputPath"] as? String
                ?: throw IllegalArgumentException("Frame output path is required.")
            val maxWidth = (params["maxWidth"] as? Number)?.toInt() ?: 0
            val maxHeight = (params["maxHeight"] as? Number)?.toInt() ?: 0

            synchronized(session.lock) {
                if (session.closed) {
                    throw IllegalStateException("Video frame session is unavailable.")
                }
                extractVideoFrame(
                    retriever = session.retriever,
                    timeUs = timeUs,
                    outputPath = outputPath,
                    maxWidth = maxWidth,
                    maxHeight = maxHeight,
                )
            }
        }

        AsyncFunction("closeVideoFrameSession") { sessionId: String ->
            videoFrameSessions.remove(sessionId)?.let { session ->
                synchronized(session.lock) {
                    if (!session.closed) {
                        session.closed = true
                        session.retriever.release()
                    }
                }
            }
        }

        AsyncFunction("encodeVideo") { params: Map<String, Any?>, promise: Promise ->
            val jobId = params["jobId"] as? String
                ?: throw IllegalArgumentException("jobId is required.")
            val framePaths = (params["framePaths"] as? List<*>)
                ?.mapNotNull { it as? String }
                ?: emptyList()
            val audioPath = params["audioPath"] as? String
            val videoAudioSegments =
                (params["videoAudioSegments"] as? List<*>)
                    ?.mapNotNull(::parseVideoAudioSegment)
                    ?: emptyList()
            val audioSampleRate = (params["audioSampleRate"] as? Number)?.toInt()
                ?: throw IllegalArgumentException("Audio sample rate is required.")
            val audioChannels = (params["audioChannels"] as? Number)?.toInt()
                ?: throw IllegalArgumentException("Audio channel count is required.")
            val audioBitrate = (params["audioBitrate"] as? Number)?.toInt()
                ?: throw IllegalArgumentException("Audio bitrate is required.")
            val musicVolume = (params["musicVolume"] as? Number)?.toFloat()
                ?: throw IllegalArgumentException("Music volume is required.")
            val videoAudioVolume = (params["videoAudioVolume"] as? Number)?.toFloat()
                ?: throw IllegalArgumentException("Video audio volume is required.")
            val limiterThreshold = (params["limiterThreshold"] as? Number)?.toFloat()
                ?: throw IllegalArgumentException("Audio limiter threshold is required.")
            val duckingWindowMs = (params["duckingWindowMs"] as? Number)?.toInt()
                ?: throw IllegalArgumentException("Audio ducking window is required.")
            val duckingReleaseMs = (params["duckingReleaseMs"] as? Number)?.toInt()
                ?: throw IllegalArgumentException("Audio ducking release is required.")
            val outputPath = params["outputPath"] as? String
                ?: throw IllegalArgumentException("outputPath is required.")
            val width = (params["width"] as? Number)?.toInt() ?: 0
            val height = (params["height"] as? Number)?.toInt() ?: 0
            val fps = (params["fps"] as? Number)?.toInt() ?: 0
            val bitrate = (params["bitrate"] as? Number)?.toInt() ?: 0
            val iFrameIntervalSeconds =
                (params["iFrameIntervalSeconds"] as? Number)?.toInt() ?: 0

            val cancelled = AtomicBoolean(false)
            activeExports[jobId] = cancelled
            try {
                val encoded = encodeVideo(
                    jobId = jobId,
                    framePaths = framePaths,
                    audioPath = audioPath,
                    videoAudioSegments = videoAudioSegments,
                    audioSampleRate = audioSampleRate,
                    audioChannels = audioChannels,
                    audioBitrate = audioBitrate,
                    musicVolume = musicVolume,
                    videoAudioVolume = videoAudioVolume,
                    limiterThreshold = limiterThreshold,
                    duckingWindowMs = duckingWindowMs,
                    duckingReleaseMs = duckingReleaseMs,
                    outputPath = outputPath,
                    width = width,
                    height = height,
                    fps = fps,
                    bitrate = bitrate,
                    iFrameIntervalSeconds = iFrameIntervalSeconds,
                    cancelled = cancelled,
                )
                promise.resolve(
                    mapOf(
                        "outputPath" to encoded.outputPath,
                        "codec" to encoded.codec,
                        "mimeType" to encoded.mimeType,
                        "width" to encoded.width,
                        "height" to encoded.height,
                        "fps" to encoded.fps,
                        "bitrate" to encoded.bitrate,
                    ),
                )
            } catch (error: CancellationException) {
                promise.reject("VIDEO_EXPORT_CANCELLED", "Video export was cancelled.", error)
            } catch (error: Throwable) {
                promise.reject(
                    "VIDEO_EXPORT_FAILED",
                    error.message ?: "Unable to export video.",
                    error,
                )
            } finally {
                activeExports.remove(jobId)
            }
        }

        AsyncFunction("cancelExport") { jobId: String ->
            activeExports[jobId]?.set(true)
        }

        View(FilteredVideoView::class) {
            Events("onVideoReady", "onVideoError")

            Prop("uri") { view: FilteredVideoView, uri: String? ->
                view.setSource(uri)
            }
            Prop("playing") { view: FilteredVideoView, playing: Boolean ->
                view.setPlaying(playing)
            }
            Prop("muted") { view: FilteredVideoView, muted: Boolean ->
                view.setMuted(muted)
            }
            Prop("seekPositionSeconds") { view: FilteredVideoView, seconds: Double ->
                view.setSeekPosition(seconds)
            }
            Prop("seekToken") { view: FilteredVideoView, token: String? ->
                view.setSeekToken(token)
            }
            Prop("trimStartSeconds") { view: FilteredVideoView, seconds: Double ->
                view.setTrimRangeStart(seconds)
            }
            Prop("trimEndSeconds") { view: FilteredVideoView, seconds: Double? ->
                view.setTrimRangeEnd(seconds)
            }
            Prop("filterMatrix") { view: FilteredVideoView, matrix: List<Double>? ->
                view.setColorMatrix(matrix)
            }
            Prop("clipPath") { view: FilteredVideoView, config: Map<String, Any?>? ->
                view.setClipPath(config)
            }
            Prop("objectPosition") { view: FilteredVideoView, values: List<Double>? ->
                view.setObjectPosition(values)
            }
            Prop("filterType") { view: FilteredVideoView, filterType: String? ->
                view.setFilterType(filterType)
            }
            Prop("blur") { view: FilteredVideoView, blur: Double ->
                view.setBlur(blur)
            }
            Prop("opacity") { view: FilteredVideoView, opacity: Double ->
                view.setOpacity(opacity)
            }
            Prop("flashColor") { view: FilteredVideoView, color: String? ->
                view.setFlashColor(color)
            }
            Prop("flashOpacity") { view: FilteredVideoView, opacity: Double ->
                view.setFlashOpacity(opacity)
            }
            Prop("endFadeOpacity") { view: FilteredVideoView, opacity: Double ->
                view.setEndFadeOpacity(opacity)
            }
            Prop("frameWidth") { view: FilteredVideoView, width: Double ->
                view.setFrameWidth(width)
            }
            Prop("frameHeight") { view: FilteredVideoView, height: Double ->
                view.setFrameHeight(height)
            }
            Prop("framedCardConfig") { view: FilteredVideoView, config: Map<String, Any?>? ->
                view.setFramedCardConfig(config)
            }
            Prop("wipeProgress") { view: FilteredVideoView, progress: Double? ->
                view.setWipeProgress(progress)
            }
            Prop("cellRect") { view: FilteredVideoView, rect: List<Double>? ->
                view.setCellRect(rect)
            }
        }
    }

    private fun encodeVideo(
        jobId: String,
        framePaths: List<String>,
        audioPath: String?,
        videoAudioSegments: List<VideoAudioSegment>,
        audioSampleRate: Int,
        audioChannels: Int,
        audioBitrate: Int,
        musicVolume: Float,
        videoAudioVolume: Float,
        limiterThreshold: Float,
        duckingWindowMs: Int,
        duckingReleaseMs: Int,
        outputPath: String,
        width: Int,
        height: Int,
        fps: Int,
        bitrate: Int,
        iFrameIntervalSeconds: Int,
        cancelled: AtomicBoolean,
    ): EncodedVideo {
        for (mimeType in listOf(
            MediaFormat.MIMETYPE_VIDEO_HEVC,
            MediaFormat.MIMETYPE_VIDEO_AVC,
        )) {
            try {
                return encodeVideoWithCodec(
                    jobId,
                    framePaths,
                    audioPath,
                    videoAudioSegments,
                    audioSampleRate,
                    audioChannels,
                    audioBitrate,
                    musicVolume,
                    videoAudioVolume,
                    limiterThreshold,
                    duckingWindowMs,
                    duckingReleaseMs,
                    outputPath,
                    width,
                    height,
                    fps,
                    bitrate,
                    iFrameIntervalSeconds,
                    cancelled,
                    mimeType,
                )
            } catch (error: EncoderCompatibilityException) {
                if (cancelled.get()) throw CancellationException("Video export was cancelled.")
                if (mimeType == MediaFormat.MIMETYPE_VIDEO_HEVC) continue
                throw EncoderCompatibilityException(
                    "No compatible HEVC or AVC encoder is available for " +
                        "${width}x${height} at ${fps} FPS.",
                    error,
                )
            } catch (error: EncoderRuntimeException) {
                if (cancelled.get()) throw CancellationException("Video export was cancelled.")
                if (mimeType == MediaFormat.MIMETYPE_VIDEO_HEVC) continue
                throw EncoderRuntimeException(
                    "Both HEVC and AVC encoders failed while exporting ${width}x${height} at ${fps} FPS.",
                    error,
                )
            }
        }
        throw IllegalStateException(
            "No compatible HEVC or AVC encoder could complete the export.",
        )
    }

    private fun encodeVideoWithCodec(
        jobId: String,
        framePaths: List<String>,
        audioPath: String?,
        videoAudioSegments: List<VideoAudioSegment>,
        audioSampleRate: Int,
        audioChannels: Int,
        audioBitrate: Int,
        musicVolume: Float,
        videoAudioVolume: Float,
        limiterThreshold: Float,
        duckingWindowMs: Int,
        duckingReleaseMs: Int,
        outputPath: String,
        width: Int,
        height: Int,
        fps: Int,
        bitrate: Int,
        iFrameIntervalSeconds: Int,
        cancelled: AtomicBoolean,
        mimeType: String,
    ): EncodedVideo {
        validateSettings(framePaths, width, height, fps, bitrate, iFrameIntervalSeconds)

        val outputFile = File(toLocalPath(outputPath))
        outputFile.parentFile?.mkdirs()
        if (outputFile.exists() && !outputFile.delete()) {
            throw IllegalStateException("Unable to replace the existing output file.")
        }

        var encoder: MediaCodec? = null
        var encoderStarted = false
        var inputSurface: Surface? = null
        var eglInput: EglVideoInput? = null
        var muxer: MediaMuxer? = null
        var audioExtractor: MediaExtractor? = null
        var muxerStarted = false
        var completed = false
        var audioTrackPath: String? = null
        var selectedMimeType: String? = null
        var selectedBitrate: Int? = null

        try {
            throwIfCancelled(cancelled)
            val localAudioPath = audioPath
                ?.let(::toLocalPath)
                ?.takeIf { File(it).exists() }
            audioTrackPath = prepareMixedAudioTrack(
                musicPath = localAudioPath,
                segments = videoAudioSegments,
                durationUs = framePaths.size * 1_000_000L / fps,
                outputDirectory = outputFile.parentFile!!,
                sampleRate = audioSampleRate,
                channelCount = audioChannels,
                audioBitrate = audioBitrate,
                musicVolume = musicVolume,
                videoAudioVolume = videoAudioVolume,
                limiterThreshold = limiterThreshold,
                duckingWindowMs = duckingWindowMs,
                duckingReleaseMs = duckingReleaseMs,
                cancelled = cancelled,
            )
            val format = MediaFormat.createVideoFormat(mimeType, width, height).apply {
                setInteger(MediaFormat.KEY_BIT_RATE, bitrate)
                setInteger(MediaFormat.KEY_FRAME_RATE, fps)
                setInteger(MediaFormat.KEY_I_FRAME_INTERVAL, iFrameIntervalSeconds)
                setInteger(
                    MediaFormat.KEY_COLOR_FORMAT,
                    MediaCodecInfo.CodecCapabilities.COLOR_FormatSurface,
                )
            }
            val selection = findVideoEncoder(format, mimeType)
            selectedBitrate = selection.bitrate
            val candidate = try {
                MediaCodec.createByCodecName(selection.name)
            } catch (error: java.io.IOException) {
                throw EncoderCompatibilityException(
                    "Unable to create the selected video encoder.",
                    error,
                )
            } catch (error: IllegalArgumentException) {
                throw EncoderCompatibilityException(
                    "The selected video encoder is unavailable.",
                    error,
                )
            } catch (error: IllegalStateException) {
                throw EncoderCompatibilityException(
                    "The selected video encoder could not be created.",
                    error,
                )
            }
            encoder = candidate
            try {
                candidate.configure(
                    format,
                    null,
                    null,
                    MediaCodec.CONFIGURE_FLAG_ENCODE,
                )
                val surface = candidate.createInputSurface()
                inputSurface = surface
                candidate.start()
            } catch (error: MediaCodec.CodecException) {
                throw EncoderCompatibilityException(
                    "The selected video encoder rejected the requested configuration.",
                    error,
                )
            } catch (error: IllegalArgumentException) {
                throw EncoderCompatibilityException(
                    "The selected video encoder rejected the requested configuration.",
                    error,
                )
            } catch (error: IllegalStateException) {
                throw EncoderCompatibilityException(
                    "The selected video encoder could not be initialized.",
                    error,
                )
            } catch (error: UnsupportedOperationException) {
                throw EncoderCompatibilityException(
                    "The selected video encoder does not support surface input.",
                    error,
                )
            }
            encoderStarted = true
            selectedMimeType = mimeType
            eglInput = EglVideoInput(
                encoderSurface = requireNotNull(inputSurface),
                width = width,
                height = height,
            )

            muxer = MediaMuxer(
                outputFile.absolutePath,
                MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4,
            )
            var videoTrack = -1
            var audioTrack = -1
            val bufferInfo = MediaCodec.BufferInfo()
            var encoderDone = false

            if (audioTrackPath != null) {
                audioExtractor = MediaExtractor().apply {
                    setDataSource(audioTrackPath)
                }
                val trackIndex = findAudioTrack(audioExtractor)
                    ?: throw IllegalStateException("Prepared audio track was not found.")
                audioExtractor.selectTrack(trackIndex)
                audioTrack = muxer.addTrack(audioExtractor.getTrackFormat(trackIndex))
            }

            fun drainEncoder(endOfStream: Boolean) {
                if (endOfStream) {
                    runEncoderOperation("signaling end of input") {
                        encoder!!.signalEndOfInputStream()
                    }
                }

                while (true) {
                    throwIfCancelled(cancelled)
                    val outputIndex = runEncoderOperation("draining encoded output") {
                        encoder!!.dequeueOutputBuffer(bufferInfo, 10_000)
                    }
                    when {
                        outputIndex == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED -> {
                            if (videoTrack < 0) {
                                videoTrack = muxer!!.addTrack(encoder!!.outputFormat)
                                muxer!!.start()
                                muxerStarted = true
                            }
                        }
                        outputIndex >= 0 -> {
                            val outputBuffer = runEncoderOperation("reading encoded output") {
                                encoder!!.getOutputBuffer(outputIndex)
                            }
                                ?: throw EncoderRuntimeException(
                                    "The video encoder output buffer is unavailable.",
                                    IllegalStateException("Encoder output buffer is unavailable."),
                                )
                            if (bufferInfo.size > 0 && muxerStarted) {
                                outputBuffer.position(bufferInfo.offset)
                                outputBuffer.limit(bufferInfo.offset + bufferInfo.size)
                                muxer!!.writeSampleData(videoTrack, outputBuffer, bufferInfo)
                            }
                            runEncoderOperation("releasing encoded output") {
                                encoder!!.releaseOutputBuffer(outputIndex, false)
                            }
                            if ((bufferInfo.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM) != 0) {
                                encoderDone = true
                                return
                            }
                        }
                        else -> return
                    }
                }
            }

            var lastDecodedPath: String? = null
            var lastDecodedBitmap: Bitmap? = null
            try {
                framePaths.forEachIndexed { index, framePath ->
                    throwIfCancelled(cancelled)
                    val bitmap = if (framePath == lastDecodedPath && lastDecodedBitmap != null) {
                        lastDecodedBitmap!!
                    } else {
                        lastDecodedBitmap?.recycle()
                        lastDecodedBitmap = null
                        val fresh = decodeFrame(framePath, width, height)
                        lastDecodedPath = framePath
                        lastDecodedBitmap = fresh
                        fresh
                    }
                    val presentationTimeNs =
                        index.toLong() * 1_000_000_000L / fps
                    eglInput!!.drawFrame(bitmap, presentationTimeNs)

                    drainEncoder(false)
                    sendProgress(jobId, index + 1, framePaths.size)
                }
            } finally {
                lastDecodedBitmap?.recycle()
            }

            drainEncoder(true)
            while (!encoderDone) drainEncoder(false)

            if (audioTrack >= 0 && muxerStarted) {
                writeAudioSamples(
                    audioExtractor!!,
                    muxer!!,
                    audioTrack,
                    framePaths.size * 1_000_000L / fps,
                    audioExtractor!!.sampleTrackIndex,
                )
            }
            completed = true
        } finally {
            val cleanupFailures = mutableListOf<Exception>()
            fun cleanup(action: () -> Unit) {
                try {
                    action()
                } catch (error: Exception) {
                    cleanupFailures.add(error)
                }
            }

            cleanup { audioExtractor?.release() }
            if (muxerStarted) {
                try {
                    muxer?.stop()
                } catch (_: Exception) {
                }
            }
            cleanup { muxer?.release() }
            cleanup { eglInput?.release() }
            cleanup { inputSurface?.release() }
            if (encoderStarted) {
                try {
                    encoder?.stop()
                } catch (_: Exception) {
                }
            }
            cleanup { encoder?.release() }
            audioTrackPath?.let { path ->
                cleanup {
                    val temporaryAudio = File(path)
                    if (temporaryAudio.exists() && !temporaryAudio.delete()) {
                        throw java.io.IOException(
                            "Unable to remove the temporary audio track.",
                        )
                    }
                }
            }
            if (!completed && outputFile.exists()) {
                cleanup {
                    if (!outputFile.delete()) {
                        throw java.io.IOException(
                            "Unable to remove incomplete video output.",
                        )
                    }
                }
            }
            // Only surface cleanup problems when the export itself succeeded;
            // otherwise they would replace the original error and defeat the
            // HEVC -> AVC fallback in encodeVideo().
            if (cleanupFailures.isNotEmpty() && completed) {
                val cleanupError = IllegalStateException(
                    "Unable to clean up all video export resources.",
                    cleanupFailures.first(),
                )
                cleanupFailures.drop(1).forEach {
                    cleanupError.addSuppressed(it)
                }
                throw cleanupError
            }
        }

        val mimeType = requireNotNull(selectedMimeType)
        return EncodedVideo(
            outputPath = outputPath,
            codec = if (mimeType == MediaFormat.MIMETYPE_VIDEO_HEVC) "hevc" else "avc",
            mimeType = mimeType,
            width = width,
            height = height,
            fps = fps,
            bitrate = requireNotNull(selectedBitrate),
        )
    }

    private fun parseVideoAudioSegment(value: Any?): VideoAudioSegment? {
        val segment = value as? Map<*, *> ?: return null
        val uri = segment["uri"] as? String ?: return null
        val startTimeUs = (segment["startTimeUs"] as? Number)?.toLong() ?: return null
        val endTimeUs = (segment["endTimeUs"] as? Number)?.toLong() ?: return null
        val sourceStartTimeUs =
            (segment["sourceStartTimeUs"] as? Number)?.toLong() ?: 0L
        val sourceEndTimeUs =
            (segment["sourceEndTimeUs"] as? Number)?.toLong()
        if (
            uri.isBlank() ||
            startTimeUs < 0 ||
            endTimeUs <= startTimeUs ||
            sourceStartTimeUs < 0 ||
            (sourceEndTimeUs != null && sourceEndTimeUs <= sourceStartTimeUs)
        ) {
            return null
        }
        return VideoAudioSegment(
            uri,
            startTimeUs,
            endTimeUs,
            sourceStartTimeUs,
            sourceEndTimeUs,
        )
    }

    private fun softLimit(sample: Float, threshold: Float): Float {
        val magnitude = kotlin.math.abs(sample)
        if (magnitude <= threshold) return sample
        val range = 1f - threshold
        val attenuation = 1.0 -
            kotlin.math.exp(-((magnitude - threshold) / range).toDouble())
        val limited = threshold + range * attenuation.toFloat()
        return kotlin.math.sign(sample) * limited
    }

    private fun prepareMixedAudioTrack(
        musicPath: String?,
        segments: List<VideoAudioSegment>,
        durationUs: Long,
        outputDirectory: File,
        sampleRate: Int,
        channelCount: Int,
        audioBitrate: Int,
        musicVolume: Float,
        videoAudioVolume: Float,
        limiterThreshold: Float,
        duckingWindowMs: Int,
        duckingReleaseMs: Int,
        cancelled: AtomicBoolean,
    ): String? {
        if (
            durationUs <= 0 ||
            sampleRate <= 0 ||
            channelCount !in 1..2 ||
            audioBitrate <= 0 ||
            musicVolume !in 0f..1f ||
            videoAudioVolume !in 0f..1f ||
            limiterThreshold <= 0f ||
            limiterThreshold >= 1f ||
            duckingWindowMs <= 0 ||
            duckingReleaseMs <= 0
        ) {
            throw IllegalArgumentException("Invalid audio mix settings.")
        }
        if (
            (segments.isEmpty() || videoAudioVolume == 0f) &&
            (musicPath == null || musicVolume == 0f)
        ) {
            return null
        }
        if (durationUs > (Long.MAX_VALUE - 999_999L) / sampleRate) {
            throw IllegalArgumentException("The export audio duration is too long to mix.")
        }
        val frameCountLong =
            (durationUs * sampleRate + 999_999L) / 1_000_000L
        if (frameCountLong > Int.MAX_VALUE / channelCount) {
            throw IllegalArgumentException("The export audio duration is too long to mix.")
        }

        val frameCount = frameCountLong.toInt()
        val outputFile = File(
            outputDirectory,
            "mixed-audio-${System.nanoTime()}.m4a",
        )
        val tempFiles = mutableListOf<File>()
        val pcmSources = mutableMapOf<String, PcmSource>()
        val groupedSegments = segments.groupBy { toLocalPath(it.uri) }
        var musicSource: PcmSource? = null
        var mixedPcmFile: File? = null

        fun openPcmSource(decoded: DecodedPcm): PcmSource {
            if (decoded.sampleRate <= 0 || decoded.channelCount <= 0) {
                throw IllegalStateException("Decoded audio has an invalid format.")
            }
            val bytesPerSample = when (decoded.encoding) {
                3 -> 1
                4 -> 4
                2 -> 2
                else -> throw IllegalStateException(
                    "Decoded audio uses an unsupported PCM encoding.",
                )
            }
            val sourceFrameSize = decoded.channelCount * bytesPerSample
            val sourceFrameCount = decoded.file.length() / sourceFrameSize
            val targetFrameCount = (
                sourceFrameCount * sampleRate + decoded.sampleRate - 1
                ) / decoded.sampleRate
            return PcmSource(
                decoded = decoded,
                file = RandomAccessFile(decoded.file, "r"),
                sourceFrameCount = sourceFrameCount,
                targetFrameCount = targetFrameCount,
            )
        }

        try {
            val context = appContext.reactContext?.applicationContext
                ?: throw IllegalStateException("Application context is unavailable.")
            if (segments.isNotEmpty() && videoAudioVolume > 0f) {
                for ((path, sourceSegments) in groupedSegments) {
                    throwIfCancelled(cancelled)
                    val neededUs = sourceSegments.maxOf {
                        it.sourceEndTimeUs
                            ?: (it.sourceStartTimeUs + it.endTimeUs - it.startTimeUs)
                    }
                    val decodedFile = File(
                        outputDirectory,
                        "decoded-audio-${System.nanoTime()}.pcm",
                    )
                    tempFiles.add(decodedFile)
                    val decoded = decodeAudioPcm(
                        path,
                        neededUs,
                        context,
                        decodedFile,
                        cancelled,
                    ) ?: continue
                    val source = openPcmSource(decoded)
                    if (source.sourceFrameCount > 0) {
                        pcmSources[path] = source
                    } else {
                        source.file.close()
                    }
                }
            }

            if (musicPath != null && musicVolume > 0f) {
                throwIfCancelled(cancelled)
                val decodedFile = File(
                    outputDirectory,
                    "decoded-music-${System.nanoTime()}.pcm",
                )
                tempFiles.add(decodedFile)
                val decoded = decodeAudioPcm(
                    musicPath,
                    durationUs,
                    context,
                    decodedFile,
                    cancelled,
                )
                if (decoded != null) {
                    val source = openPcmSource(decoded)
                    if (source.sourceFrameCount > 0) {
                        musicSource = source
                    } else {
                        source.file.close()
                    }
                }
            }

            if (pcmSources.isEmpty() && musicSource == null) return null

            mixedPcmFile = File(
                outputDirectory,
                "mixed-audio-${System.nanoTime()}.pcm",
            )
            tempFiles.add(mixedPcmFile!!)
            val windowFrames = maxOf(1, sampleRate * duckingWindowMs / 1_000)
            val chunkFrames =
                maxOf(windowFrames, sampleRate / windowFrames * windowFrames)
            val releaseFrames = maxOf(1, sampleRate * duckingReleaseMs / 1_000)
            var currentMusicGain = musicVolume

            FileOutputStream(mixedPcmFile!!).use { pcmOutput ->
                for (chunkStart in 0 until frameCount step chunkFrames) {
                    throwIfCancelled(cancelled)
                    val chunkFrameCount = minOf(chunkFrames, frameCount - chunkStart)
                    val chunkEnd = chunkStart + chunkFrameCount
                    val clipMix = FloatArray(chunkFrameCount * channelCount)
                    val musicMix = FloatArray(chunkFrameCount * channelCount)

                    for ((path, sourceSegments) in groupedSegments) {
                        val source = pcmSources[path] ?: continue
                        for (segment in sourceSegments) {
                            val destinationStart = (
                                segment.startTimeUs * sampleRate / 1_000_000L
                                ).toInt().coerceIn(0, frameCount)
                            val destinationEnd = (
                                segment.endTimeUs * sampleRate / 1_000_000L
                                ).toInt().coerceIn(destinationStart, frameCount)
                            val overlapStart = maxOf(destinationStart, chunkStart)
                            val overlapEnd = minOf(destinationEnd, chunkEnd)
                            if (overlapEnd <= overlapStart) continue

                            val sourceStart = (
                                (segment.sourceStartTimeUs - source.decoded.firstSampleTimeUs)
                                    .coerceAtLeast(0L) * sampleRate / 1_000_000L
                                )
                            val sourceEnd = segment.sourceEndTimeUs?.let {
                                ((it - source.decoded.firstSampleTimeUs)
                                    .coerceAtLeast(0L) * sampleRate / 1_000_000L)
                                    .coerceAtMost(source.targetFrameCount)
                            } ?: source.targetFrameCount
                            val sourceRangeFrames = sourceEnd - sourceStart
                            if (sourceRangeFrames <= 0L) continue

                            var outputFrame = overlapStart
                            while (outputFrame < overlapEnd) {
                                val relativeFrame =
                                    (outputFrame - destinationStart).toLong()
                                val sourceOffset = relativeFrame % sourceRangeFrames
                                val framesToRead = minOf(
                                    (overlapEnd - outputFrame).toLong(),
                                    sourceRangeFrames - sourceOffset,
                                ).toInt()
                                val samples = resamplePcm(
                                    source,
                                    sourceStart + sourceOffset,
                                    framesToRead,
                                    sampleRate,
                                    channelCount,
                                )
                                val targetOffset =
                                    (outputFrame - chunkStart) * channelCount
                                for (index in samples.indices) {
                                    clipMix[targetOffset + index] +=
                                        samples[index] * videoAudioVolume
                                }
                                outputFrame += framesToRead
                            }
                        }
                    }

                    musicSource?.let { source ->
                        val samples = resamplePcm(
                            source,
                            chunkStart.toLong(),
                            chunkFrameCount,
                            sampleRate,
                            channelCount,
                        )
                        samples.copyInto(musicMix)
                    }

                    for (windowStart in 0 until chunkFrameCount step windowFrames) {
                        val windowEnd = minOf(chunkFrameCount, windowStart + windowFrames)
                        var clipPeak = 0f
                        var musicPeak = 0f
                        for (frame in windowStart until windowEnd) {
                            for (channel in 0 until channelCount) {
                                val sampleIndex = frame * channelCount + channel
                                clipPeak = maxOf(
                                    clipPeak,
                                    kotlin.math.abs(clipMix[sampleIndex]),
                                )
                                musicPeak = maxOf(
                                    musicPeak,
                                    kotlin.math.abs(musicMix[sampleIndex]),
                                )
                            }
                        }

                        val targetMusicGain = if (
                            musicPeak == 0f ||
                            clipPeak >= limiterThreshold ||
                            musicVolume == 0f
                        ) {
                            0f
                        } else {
                            minOf(
                                musicVolume,
                                (limiterThreshold - clipPeak) / musicPeak,
                            )
                        }
                        currentMusicGain = if (targetMusicGain < currentMusicGain) {
                            targetMusicGain
                        } else {
                            minOf(
                                targetMusicGain,
                                currentMusicGain + musicVolume *
                                    (windowEnd - windowStart) / releaseFrames,
                            )
                        }

                        for (frame in windowStart until windowEnd) {
                            for (channel in 0 until channelCount) {
                                val sampleIndex = frame * channelCount + channel
                                val combined = clipMix[sampleIndex] +
                                    musicMix[sampleIndex] * currentMusicGain
                                clipMix[sampleIndex] =
                                    softLimit(combined, limiterThreshold)
                            }
                        }
                    }

                    val pcmBytes = ByteBuffer
                        .allocate(clipMix.size * 4)
                        .order(ByteOrder.LITTLE_ENDIAN)
                    clipMix.forEach { pcmBytes.putFloat(it) }
                    pcmOutput.write(pcmBytes.array())
                }
            }

            encodePcmToAac(
                mixedPcmFile!!,
                frameCount,
                sampleRate,
                channelCount,
                audioBitrate,
                outputFile.absolutePath,
                cancelled,
            )
            return outputFile.absolutePath
        } catch (error: Throwable) {
            outputFile.delete()
            throw error
        } finally {
            pcmSources.values.forEach { source ->
                source.file.close()
            }
            musicSource?.file?.close()
            tempFiles.forEach { it.delete() }
        }
    }

    private fun decodeAudioPcm(
        path: String,
        maxDurationUs: Long,
        context: android.content.Context,
        pcmFile: File,
        cancelled: AtomicBoolean,
    ): DecodedPcm? {
        val extractor = MediaExtractor()
        val uri = Uri.parse(path)
        val decoder: MediaCodec
        var decoderStarted = false
        try {
            when (uri.scheme?.lowercase()) {
                "content", "file" -> extractor.setDataSource(context, uri, null)
                else -> extractor.setDataSource(path)
            }
            val trackIndex = findAudioTrack(extractor) ?: return null
            extractor.selectTrack(trackIndex)
            val sourceFormat = extractor.getTrackFormat(trackIndex)
            val mime = sourceFormat.getString(MediaFormat.KEY_MIME)
                ?: throw IllegalArgumentException("The selected video audio codec is unsupported.")
            decoder = MediaCodec.createDecoderByType(mime)
            var outputRate = sourceFormat.getInteger(MediaFormat.KEY_SAMPLE_RATE)
            var outputChannels = sourceFormat.getInteger(MediaFormat.KEY_CHANNEL_COUNT)
            var outputEncoding = 2
            var firstSampleTimeUs = 0L
            var firstSampleSeen = false

            try {
                val decoded = FileOutputStream(pcmFile).use { pcmOutput ->
                    decoder.configure(sourceFormat, null, null, 0)
                    decoder.start()
                    decoderStarted = true
                    val info = MediaCodec.BufferInfo()
                    var inputDone = false
                    var outputDone = false

                    while (!outputDone) {
                        throwIfCancelled(cancelled)
                        if (!inputDone) {
                            val inputIndex = decoder.dequeueInputBuffer(10_000)
                            if (inputIndex >= 0) {
                                val inputBuffer = decoder.getInputBuffer(inputIndex)
                                    ?: throw IllegalStateException(
                                        "Audio decoder input is unavailable.",
                                    )
                                val size = extractor.readSampleData(inputBuffer, 0)
                                if (
                                    size < 0 ||
                                    (maxDurationUs > 0 &&
                                        extractor.sampleTime >= maxDurationUs)
                                ) {
                                    decoder.queueInputBuffer(
                                        inputIndex,
                                        0,
                                        0,
                                        0,
                                        MediaCodec.BUFFER_FLAG_END_OF_STREAM,
                                    )
                                    inputDone = true
                                } else {
                                    decoder.queueInputBuffer(
                                        inputIndex,
                                        0,
                                        size,
                                        extractor.sampleTime,
                                        extractor.sampleFlags,
                                    )
                                    extractor.advance()
                                }
                            }
                        }

                        val outputIndex = decoder.dequeueOutputBuffer(info, 10_000)
                        when {
                            outputIndex == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED -> {
                                val format = decoder.outputFormat
                                outputRate = format.getInteger(
                                    MediaFormat.KEY_SAMPLE_RATE,
                                    outputRate,
                                )
                                outputChannels = format.getInteger(
                                    MediaFormat.KEY_CHANNEL_COUNT,
                                    outputChannels,
                                )
                                outputEncoding = format.getInteger(
                                    MediaFormat.KEY_PCM_ENCODING,
                                    2,
                                )
                            }
                            outputIndex >= 0 -> {
                                if (info.size > 0) {
                                    if (!firstSampleSeen) {
                                        firstSampleTimeUs = info.presentationTimeUs
                                        firstSampleSeen = true
                                    }
                                    val output = decoder.getOutputBuffer(outputIndex)
                                        ?: throw IllegalStateException(
                                            "Audio decoder output is unavailable.",
                                        )
                                    val bytes = ByteArray(info.size)
                                    output.position(info.offset)
                                    output.get(bytes)
                                    pcmOutput.write(bytes)
                                }
                                decoder.releaseOutputBuffer(outputIndex, false)
                                if (
                                    (info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM) != 0
                                ) {
                                    outputDone = true
                                }
                            }
                        }
                    }

                    if (pcmFile.length() == 0L) {
                        null
                    } else {
                        DecodedPcm(
                            sampleRate = outputRate,
                            channelCount = outputChannels,
                            encoding = outputEncoding,
                            firstSampleTimeUs = firstSampleTimeUs,
                            file = pcmFile,
                        )
                    }
                }
                if (decoded == null) pcmFile.delete()
                return decoded
            } catch (error: Throwable) {
                pcmFile.delete()
                throw error
            } finally {
                if (decoderStarted) {
                    try {
                        decoder.stop()
                    } catch (_: Exception) {
                    }
                }
                decoder.release()
            }
        } finally {
            extractor.release()
        }
    }

    private fun resamplePcm(
        source: PcmSource,
        targetStartFrame: Long,
        targetFrameCount: Int,
        targetSampleRate: Int,
        targetChannels: Int,
    ): FloatArray {
        val pcm = source.decoded
        if (pcm.sampleRate <= 0 || pcm.channelCount <= 0) {
            throw IllegalStateException("Decoded audio has an invalid format.")
        }
        val bytesPerSample = when (pcm.encoding) {
            3 -> 1
            4 -> 4
            else -> 2
        }
        val sourceFrameSize = pcm.channelCount * bytesPerSample
        if (source.sourceFrameCount == 0L || targetFrameCount <= 0) {
            return FloatArray(0)
        }
        val result = FloatArray(targetFrameCount * targetChannels)
        val availableFrames = minOf(
            targetFrameCount.toLong(),
            (source.targetFrameCount - targetStartFrame).coerceAtLeast(0L),
        ).toInt()
        if (availableFrames == 0) return result
        val firstPosition =
            targetStartFrame.toDouble() * pcm.sampleRate / targetSampleRate
        val lastPosition =
            (targetStartFrame + availableFrames - 1).toDouble() *
                pcm.sampleRate / targetSampleRate
        val readStartFrame = firstPosition.toLong()
            .coerceIn(0L, source.sourceFrameCount - 1)
        val readEndFrame = (lastPosition.toLong() + 1)
            .coerceIn(readStartFrame, source.sourceFrameCount - 1)
        val readFrameCount = (readEndFrame - readStartFrame + 1).toInt()
        val sourceBytes = ByteArray(readFrameCount * sourceFrameSize)
        source.file.seek(readStartFrame * sourceFrameSize)
        source.file.readFully(sourceBytes)
        val sourceBuffer = ByteBuffer.wrap(sourceBytes).order(ByteOrder.LITTLE_ENDIAN)

        fun sample(frame: Long, channel: Int): Float {
            val sourceChannel = if (pcm.channelCount == 1) 0 else channel.coerceAtMost(
                pcm.channelCount - 1,
            )
            val offset = (frame - readStartFrame).toInt() * sourceFrameSize +
                sourceChannel * bytesPerSample
            return when (pcm.encoding) {
                3 -> ((sourceBuffer.get(offset).toInt() and 0xff) - 128) / 128f
                4 -> sourceBuffer.getFloat(offset).takeIf { it.isFinite() } ?: 0f
                2 -> sourceBuffer.getShort(offset) / 32768f
                else -> throw IllegalStateException(
                    "Decoded audio uses an unsupported PCM encoding.",
                )
            }
        }

        for (frame in 0 until availableFrames) {
            val targetFrame = targetStartFrame + frame
            val sourcePosition =
                targetFrame.toDouble() * pcm.sampleRate / targetSampleRate
            val low = sourcePosition.toLong()
                .coerceIn(0L, source.sourceFrameCount - 1)
            val high = (low + 1).coerceAtMost(source.sourceFrameCount - 1)
            val fraction = (sourcePosition - low).toFloat()
            for (channel in 0 until targetChannels) {
                val a = sample(low, channel)
                val b = sample(high, channel)
                result[frame * targetChannels + channel] = a + (b - a) * fraction
            }
        }
        return result
    }

    private fun encodePcmToAac(
        pcmFile: File,
        frameCount: Int,
        sampleRate: Int,
        channelCount: Int,
        audioBitrate: Int,
        outputPath: String,
        cancelled: AtomicBoolean,
    ) {
        val encoder = MediaCodec.createEncoderByType(MediaFormat.MIMETYPE_AUDIO_AAC)
        val muxer = MediaMuxer(outputPath, MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4)
        var encoderStarted = false
        var muxerStarted = false
        var pcmInput: RandomAccessFile? = null
        try {
            pcmInput = RandomAccessFile(pcmFile, "r")
            val format = MediaFormat.createAudioFormat(
                MediaFormat.MIMETYPE_AUDIO_AAC,
                sampleRate,
                channelCount,
            ).apply {
                setInteger(MediaFormat.KEY_BIT_RATE, audioBitrate)
                setInteger(
                    MediaFormat.KEY_AAC_PROFILE,
                    MediaCodecInfo.CodecProfileLevel.AACObjectLC,
                )
                setInteger(MediaFormat.KEY_MAX_INPUT_SIZE, 16 * 1024)
            }
            encoder.configure(format, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE)
            encoder.start()
            encoderStarted = true

            val info = MediaCodec.BufferInfo()
            var inputFrame = 0
            var inputDone = false
            var outputDone = false
            var audioTrack = -1
            while (!outputDone) {
                throwIfCancelled(cancelled)
                if (!inputDone) {
                    val inputIndex = encoder.dequeueInputBuffer(10_000)
                    if (inputIndex >= 0) {
                        val input = encoder.getInputBuffer(inputIndex)
                            ?: throw IllegalStateException("AAC encoder input is unavailable.")
                        input.clear()
                        input.order(java.nio.ByteOrder.LITTLE_ENDIAN)
                        val frameCapacity = input.remaining() / (channelCount * 2)
                        val remainingFrames = frameCount - inputFrame
                        val framesToWrite = minOf(frameCapacity, remainingFrames)
                        if (framesToWrite <= 0) {
                            encoder.queueInputBuffer(
                                inputIndex,
                                0,
                                0,
                                inputFrame.toLong() * 1_000_000L / sampleRate,
                                MediaCodec.BUFFER_FLAG_END_OF_STREAM,
                            )
                            inputDone = true
                        } else {
                            val bytes = ByteArray(
                                framesToWrite * channelCount * Float.SIZE_BYTES,
                            )
                            pcmInput!!.readFully(bytes)
                            val samples = ByteBuffer
                                .wrap(bytes)
                                .order(ByteOrder.LITTLE_ENDIAN)
                            repeat(framesToWrite * channelCount) {
                                val value = samples.float.coerceIn(-1f, 1f)
                                input.putShort((value * 32767).toInt().toShort())
                            }
                            val presentationTimeUs =
                                inputFrame.toLong() * 1_000_000L / sampleRate
                            inputFrame += framesToWrite
                            val flags = if (inputFrame >= frameCount) {
                                inputDone = true
                                MediaCodec.BUFFER_FLAG_END_OF_STREAM
                            } else {
                                0
                            }
                            encoder.queueInputBuffer(
                                inputIndex,
                                0,
                                framesToWrite * channelCount * 2,
                                presentationTimeUs,
                                flags,
                            )
                        }
                    }
                }

                when (val outputIndex = encoder.dequeueOutputBuffer(info, 10_000)) {
                    MediaCodec.INFO_OUTPUT_FORMAT_CHANGED -> {
                        audioTrack = muxer.addTrack(encoder.outputFormat)
                        muxer.start()
                        muxerStarted = true
                    }
                    else -> if (outputIndex >= 0) {
                        val output = encoder.getOutputBuffer(outputIndex)
                            ?: throw IllegalStateException("AAC encoder output is unavailable.")
                        if (info.size > 0 && muxerStarted) {
                            output.position(info.offset)
                            output.limit(info.offset + info.size)
                            muxer.writeSampleData(audioTrack, output, info)
                        }
                        encoder.releaseOutputBuffer(outputIndex, false)
                        if ((info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM) != 0) {
                            outputDone = true
                        }
                    }
                }
            }
        } finally {
            if (muxerStarted) {
                try {
                    muxer.stop()
                } catch (_: Exception) {
                }
            }
            pcmInput?.close()
            muxer.release()
            if (encoderStarted) {
                try {
                    encoder.stop()
                } catch (_: Exception) {
                }
            }
            encoder.release()
        }
    }

    private fun prepareAudioTrack(
        sourcePath: String,
        outputDirectory: File,
        width: Int,
        height: Int,
        fps: Int,
        audioBitrate: Int,
    ): String {
        val extractor = MediaExtractor()
        extractor.setDataSource(sourcePath)
        val trackIndex = findAudioTrack(extractor)
            ?: throw IllegalArgumentException("The selected audio file does not contain an audio track.")
        extractor.selectTrack(trackIndex)
        val sourceFormat = extractor.getTrackFormat(trackIndex)
        val mime = sourceFormat.getString(MediaFormat.KEY_MIME)
            ?: throw IllegalArgumentException("The selected audio codec is unsupported.")

        if (mime == MediaFormat.MIMETYPE_AUDIO_AAC) {
            extractor.release()
            return sourcePath
        }

        val targetPath = File(
            outputDirectory,
            "audio-${System.nanoTime()}-${width}x${height}-${fps}.m4a",
        ).absolutePath

        try {
            transcodeAudio(extractor, sourceFormat, targetPath, audioBitrate)
            return targetPath
        } catch (error: Throwable) {
            File(targetPath).delete()
            throw error
        } finally {
            extractor.release()
        }
    }

    private fun transcodeAudio(
        extractor: MediaExtractor,
        sourceFormat: MediaFormat,
        outputPath: String,
        audioBitrate: Int,
    ) {
        val sourceMime = sourceFormat.getString(MediaFormat.KEY_MIME)
            ?: throw IllegalArgumentException("The selected audio codec is unsupported.")
        val sampleRate = sourceFormat.getInteger(MediaFormat.KEY_SAMPLE_RATE)
        val channelCount = sourceFormat.getInteger(MediaFormat.KEY_CHANNEL_COUNT)
        val decoder = MediaCodec.createDecoderByType(sourceMime)
        val encoder = MediaCodec.createEncoderByType(MediaFormat.MIMETYPE_AUDIO_AAC)
        val muxer = MediaMuxer(outputPath, MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4)
        var decoderStarted = false
        var encoderStarted = false
        var audioTrack = -1
        var muxerStarted = false
        var decoderInputDone = false
        var decoderOutputDone = false
        var encoderInputDone = false
        var encoderOutputDone = false
        var pendingPcm: PendingPcm? = null

        try {
            decoder.configure(sourceFormat, null, null, 0)
            decoder.start()
            decoderStarted = true

            val encoderFormat = MediaFormat.createAudioFormat(
                MediaFormat.MIMETYPE_AUDIO_AAC,
                sampleRate,
                channelCount,
            ).apply {
                setInteger(MediaFormat.KEY_BIT_RATE, audioBitrate)
                setInteger(MediaFormat.KEY_AAC_PROFILE, MediaCodecInfo.CodecProfileLevel.AACObjectLC)
                setInteger(MediaFormat.KEY_MAX_INPUT_SIZE, 16 * 1024)
            }
            encoder.configure(encoderFormat, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE)
            encoder.start()
            encoderStarted = true

            val decoderInfo = MediaCodec.BufferInfo()
            val encoderInfo = MediaCodec.BufferInfo()

            while (!encoderOutputDone) {
                if (!decoderInputDone) {
                    val inputIndex = decoder.dequeueInputBuffer(10_000)
                    if (inputIndex >= 0) {
                        val input = decoder.getInputBuffer(inputIndex)
                            ?: throw IllegalStateException("Audio decoder input is unavailable.")
                        val size = extractor.readSampleData(input, 0)
                        if (size < 0) {
                            decoder.queueInputBuffer(
                                inputIndex,
                                0,
                                0,
                                0,
                                MediaCodec.BUFFER_FLAG_END_OF_STREAM,
                            )
                            decoderInputDone = true
                        } else {
                            val timestamp = extractor.sampleTime
                            decoder.queueInputBuffer(
                                inputIndex,
                                0,
                                size,
                                timestamp,
                                extractor.sampleFlags,
                            )
                            extractor.advance()
                        }
                    }
                }

                if (!decoderOutputDone && pendingPcm == null) {
                    val outputIndex = decoder.dequeueOutputBuffer(decoderInfo, 10_000)
                    if (outputIndex >= 0) {
                        val output = decoder.getOutputBuffer(outputIndex)
                            ?: throw IllegalStateException("Audio decoder output is unavailable.")
                        if (decoderInfo.size > 0) {
                            val bytes = ByteArray(decoderInfo.size)
                            output.position(decoderInfo.offset)
                            output.get(bytes)
                            pendingPcm = PendingPcm(
                                bytes,
                                decoderInfo.presentationTimeUs,
                                decoderInfo.flags,
                            )
                        }
                        decoder.releaseOutputBuffer(outputIndex, false)
                        if ((decoderInfo.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM) != 0) {
                            decoderOutputDone = true
                        }
                    }
                }

                val pcm = pendingPcm
                if (pcm != null && !encoderInputDone) {
                    val inputIndex = encoder.dequeueInputBuffer(10_000)
                    if (inputIndex >= 0) {
                        val input = encoder.getInputBuffer(inputIndex)
                            ?: throw IllegalStateException("Audio encoder input is unavailable.")
                        input.clear()
                        input.put(pcm.bytes)
                        encoder.queueInputBuffer(
                            inputIndex,
                            0,
                            pcm.bytes.size,
                            pcm.presentationTimeUs,
                            pcm.flags,
                        )
                        pendingPcm = null
                    }
                }

                if (decoderOutputDone && pendingPcm == null && !encoderInputDone) {
                    val inputIndex = encoder.dequeueInputBuffer(10_000)
                    if (inputIndex >= 0) {
                        encoder.queueInputBuffer(
                            inputIndex,
                            0,
                            0,
                            0,
                            MediaCodec.BUFFER_FLAG_END_OF_STREAM,
                        )
                        encoderInputDone = true
                    }
                }

                while (true) {
                    val outputIndex = encoder.dequeueOutputBuffer(encoderInfo, 10_000)
                    when {
                        outputIndex == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED -> {
                            if (audioTrack < 0) {
                                audioTrack = muxer.addTrack(encoder.outputFormat)
                                muxer.start()
                                muxerStarted = true
                            }
                        }
                        outputIndex >= 0 -> {
                            val output = encoder.getOutputBuffer(outputIndex)
                                ?: throw IllegalStateException("Audio encoder output is unavailable.")
                            if (encoderInfo.size > 0 && muxerStarted) {
                                output.position(encoderInfo.offset)
                                output.limit(encoderInfo.offset + encoderInfo.size)
                                muxer.writeSampleData(audioTrack, output, encoderInfo)
                            }
                            encoder.releaseOutputBuffer(outputIndex, false)
                            if ((encoderInfo.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM) != 0) {
                                encoderOutputDone = true
                                break
                            }
                        }
                        else -> break
                    }
                }
            }
        } finally {
            if (muxerStarted) {
                try {
                    muxer.stop()
                } catch (_: Throwable) {
                }
            }
            muxer.release()
            if (encoderStarted) {
                try {
                    encoder.stop()
                } catch (_: Throwable) {
                }
            }
            encoder.release()
            if (decoderStarted) {
                try {
                    decoder.stop()
                } catch (_: Throwable) {
                }
            }
            decoder.release()
        }
    }

    private fun writeAudioSamples(
        extractor: MediaExtractor,
        muxer: MediaMuxer,
        track: Int,
        durationUs: Long,
        selectedTrackIndex: Int,
    ) {
        val maxInputSize = extractor.getTrackFormat(selectedTrackIndex).getInteger(
            MediaFormat.KEY_MAX_INPUT_SIZE,
            64 * 1024,
        )
        val buffer = ByteBuffer.allocateDirect(maxInputSize.coerceIn(4 * 1024, 1024 * 1024))
        val info = MediaCodec.BufferInfo()
        var firstTimestampUs: Long? = null

        while (true) {
            buffer.clear()
            val size = extractor.readSampleData(buffer, 0)
            if (size < 0) return

            val sourceTimestampUs = extractor.sampleTime
            if (sourceTimestampUs < 0) {
                extractor.advance()
                continue
            }
            val first = firstTimestampUs ?: sourceTimestampUs
            firstTimestampUs = first
            val timestampUs = (sourceTimestampUs - first).coerceAtLeast(0L)
            if (timestampUs > durationUs) return

            info.set(0, size, timestampUs, extractor.sampleFlags)
            muxer.writeSampleData(track, buffer, info)
            extractor.advance()
        }
    }

    private fun extractVideoFrame(
        retriever: MediaMetadataRetriever,
        timeUs: Long,
        outputPath: String,
        maxWidth: Int,
        maxHeight: Int,
    ): String {
        if (timeUs < 0 || maxWidth <= 0 || maxHeight <= 0) {
            throw IllegalArgumentException("Invalid video frame request.")
        }

        var bitmap: Bitmap? = null

        try {
            val durationUs = retriever
                .extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)
                ?.toLongOrNull()
                ?.times(1_000L)
            val normalizedTimeUs =
                if (durationUs != null && durationUs > 0) {
                    timeUs.coerceAtMost(durationUs - 1L)
                } else {
                    timeUs
                }

            // getScaledFrameAtTime scales to EXACTLY the requested size, which
            // would stretch the clip. Compute an aspect-preserving size first.
            val rotation = retriever
                .extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_ROTATION)
                ?.toIntOrNull() ?: 0
            val rawWidth = retriever
                .extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_WIDTH)
                ?.toIntOrNull()
            val rawHeight = retriever
                .extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_HEIGHT)
                ?.toIntOrNull()
            val sourceWidth = if (rotation % 180 == 0) rawWidth else rawHeight
            val sourceHeight = if (rotation % 180 == 0) rawHeight else rawWidth
            val (targetWidth, targetHeight) =
                if (sourceWidth != null && sourceHeight != null &&
                    sourceWidth > 0 && sourceHeight > 0
                ) {
                    val fit = minOf(
                        1f,
                        maxWidth.toFloat() / sourceWidth,
                        maxHeight.toFloat() / sourceHeight,
                    )
                    Pair(
                        (sourceWidth * fit).toInt().coerceAtLeast(1),
                        (sourceHeight * fit).toInt().coerceAtLeast(1),
                    )
                } else {
                    Pair(maxWidth, maxHeight)
                }

            bitmap = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
                retriever.getScaledFrameAtTime(
                    normalizedTimeUs,
                    MediaMetadataRetriever.OPTION_CLOSEST,
                    targetWidth,
                    targetHeight,
                )
            } else {
                retriever.getFrameAtTime(
                    normalizedTimeUs,
                    MediaMetadataRetriever.OPTION_CLOSEST,
                )
            } ?: throw IllegalStateException(
                "Unable to decode video frame at $normalizedTimeUs microseconds.",
            )

            val scale = minOf(
                1f,
                maxWidth.toFloat() / bitmap.width,
                maxHeight.toFloat() / bitmap.height,
            )
            if (scale < 1f) {
                val scaled = Bitmap.createScaledBitmap(
                    bitmap,
                    (bitmap.width * scale).toInt().coerceAtLeast(1),
                    (bitmap.height * scale).toInt().coerceAtLeast(1),
                    true,
                )
                bitmap.recycle()
                bitmap = scaled
            }

            val outputFile = File(toLocalPath(outputPath))
            outputFile.parentFile?.mkdirs()
            val useJpeg = outputPath.endsWith(".jpg", ignoreCase = true) ||
                outputPath.endsWith(".jpeg", ignoreCase = true)
            val compressFormat = if (useJpeg) {
                Bitmap.CompressFormat.JPEG
            } else {
                Bitmap.CompressFormat.PNG
            }
            val compressQuality = if (useJpeg) 92 else 100
            FileOutputStream(outputFile).use { output ->
                if (!bitmap.compress(compressFormat, compressQuality, output)) {
                    throw IllegalStateException("Unable to encode decoded video frame.")
                }
            }
            return outputPath
        } finally {
            bitmap?.recycle()
        }
    }

    private fun createVideoFrameRetriever(sourceUri: String): MediaMetadataRetriever {
        val context = appContext.reactContext?.applicationContext
            ?: throw IllegalStateException("Application context is unavailable.")
        val uri = Uri.parse(sourceUri)
        val retriever = MediaMetadataRetriever()
        try {
            when (uri.scheme?.lowercase()) {
                "content", "file" -> retriever.setDataSource(context, uri)
                "http", "https" -> retriever.setDataSource(sourceUri, emptyMap())
                else -> retriever.setDataSource(sourceUri)
            }
            return retriever
        } catch (error: Throwable) {
            retriever.release()
            throw error
        }
    }

    private fun toLocalPath(path: String): String {
        val uri = Uri.parse(path)
        return if (uri.scheme == "file") uri.path ?: path else path
    }

    private fun decodeFrame(framePath: String, width: Int, height: Int): Bitmap {
        val options = BitmapFactory.Options().apply {
            inPreferredConfig = Bitmap.Config.ARGB_8888
        }
        val decoded = BitmapFactory.decodeFile(toLocalPath(framePath), options)
            ?: throw IllegalStateException("Unable to decode frame: $framePath")

        if (decoded.width == width && decoded.height == height) return decoded

        val scaled = Bitmap.createScaledBitmap(decoded, width, height, true)
        decoded.recycle()
        return scaled
    }

    private fun findAudioTrack(extractor: MediaExtractor): Int? =
        (0 until extractor.trackCount).firstOrNull {
            extractor.getTrackFormat(it).getString(MediaFormat.KEY_MIME)
                ?.startsWith("audio/") == true
        }

    private inline fun <T> runEncoderOperation(
        operation: String,
        action: () -> T,
    ): T {
        try {
            return action()
        } catch (error: MediaCodec.CodecException) {
            throw EncoderRuntimeException(
                "The video encoder failed while $operation.",
                error,
            )
        } catch (error: IllegalStateException) {
            throw EncoderRuntimeException(
                "The video encoder failed while $operation.",
                error,
            )
        }
    }

    private fun validateSettings(
        framePaths: List<String>,
        width: Int,
        height: Int,
        fps: Int,
        bitrate: Int,
        iFrameIntervalSeconds: Int,
    ) {
        if (framePaths.isEmpty()) throw IllegalArgumentException("No frames were provided.")
        if (width <= 0 || height <= 0 || width % 2 != 0 || height % 2 != 0) {
            throw IllegalArgumentException("Width and height must be positive even integers.")
        }
        if (fps <= 0 || fps > 120) {
            throw IllegalArgumentException("Frame rate must be between 1 and 120.")
        }
        if (bitrate <= 0) {
            throw IllegalArgumentException("Bitrate must be greater than zero.")
        }
        if (iFrameIntervalSeconds <= 0 || iFrameIntervalSeconds > 10) {
            throw IllegalArgumentException("I-frame interval must be between 1 and 10 seconds.")
        }
    }

    private fun findVideoEncoder(
        format: MediaFormat,
        mimeType: String,
    ): VideoEncoderSelection {
        val codecList = MediaCodecList(MediaCodecList.REGULAR_CODECS)
        val width = format.getInteger(MediaFormat.KEY_WIDTH)
        val height = format.getInteger(MediaFormat.KEY_HEIGHT)
        val frameRate = format.getInteger(MediaFormat.KEY_FRAME_RATE)
        val requestedBitrate = format.getInteger(MediaFormat.KEY_BIT_RATE)

        val candidates = codecList.codecInfos
            .filter { codecInfo ->
                codecInfo.isEncoder &&
                    codecInfo.supportedTypes.any {
                        it.equals(mimeType, ignoreCase = true)
                    }
            }
            .sortedByDescending(::isHardwareAcceleratedEncoder)

        for (codecInfo in candidates) {
            try {
                val capabilities = codecInfo.getCapabilitiesForType(mimeType)
                if (!capabilities.colorFormats.contains(
                        MediaCodecInfo.CodecCapabilities.COLOR_FormatSurface,
                    )
                ) {
                    continue
                }

                val videoCapabilities = capabilities.videoCapabilities
                    ?: continue
                if (!videoCapabilities.isSizeSupported(width, height) ||
                    !videoCapabilities.areSizeAndRateSupported(
                        width,
                        height,
                        frameRate.toDouble(),
                    )
                ) {
                    continue
                }

                val bitrateRange = videoCapabilities.bitrateRange
                val actualBitrate = requestedBitrate.coerceIn(
                    bitrateRange.lower,
                    bitrateRange.upper,
                )
                format.setInteger(MediaFormat.KEY_BIT_RATE, actualBitrate)
                return VideoEncoderSelection(codecInfo.name, actualBitrate)
            } catch (_: IllegalArgumentException) {
                continue
            }
        }

        val codecLabel =
            if (mimeType == MediaFormat.MIMETYPE_VIDEO_AVC) "H.264/AVC" else "H.265/HEVC"
        throw EncoderCompatibilityException(
            "No $codecLabel encoder supports ${width}x${height} at ${frameRate} FPS.",
        )
    }

    private fun isHardwareAcceleratedEncoder(
        codecInfo: MediaCodecInfo,
    ): Boolean {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            return codecInfo.isHardwareAccelerated
        }

        return !codecInfo.name.startsWith("OMX.google.", ignoreCase = true) &&
            !codecInfo.name.startsWith("c2.android.", ignoreCase = true)
    }

    private fun throwIfCancelled(cancelled: AtomicBoolean) {
        if (cancelled.get()) throw CancellationException("Video export was cancelled.")
    }

    private fun sendProgress(jobId: String, currentFrame: Int, totalFrames: Int) {
        sendEvent(
            "onExportProgress",
            mapOf(
                "jobId" to jobId,
                "frame" to currentFrame,
                "totalFrames" to totalFrames,
                "progress" to (currentFrame * 100 / totalFrames),
            ),
        )
    }

    private data class PendingPcm(
        val bytes: ByteArray,
        val presentationTimeUs: Long,
        val flags: Int,
    )
}
