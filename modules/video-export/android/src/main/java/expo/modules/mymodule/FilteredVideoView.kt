package expo.modules.mymodule

import android.content.Context
import android.graphics.SurfaceTexture
import android.opengl.GLES11Ext
import android.opengl.GLES20
import android.opengl.GLSurfaceView
import android.graphics.PixelFormat
import android.os.Handler
import android.os.Looper
import android.view.Surface
import androidx.media3.common.MediaItem
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.common.VideoSize
import androidx.media3.exoplayer.ExoPlayer
import expo.modules.kotlin.AppContext
import expo.modules.kotlin.viewevent.EventDispatcher
import expo.modules.kotlin.views.ExpoView
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.nio.FloatBuffer
import java.util.concurrent.atomic.AtomicBoolean
import javax.microedition.khronos.egl.EGL10
import javax.microedition.khronos.egl.EGLConfig
import javax.microedition.khronos.egl.EGLDisplay
import javax.microedition.khronos.opengles.GL10
import kotlin.math.max

class FilteredVideoView(context: Context, appContext: AppContext) :
    ExpoView(context, appContext),
    GLSurfaceView.Renderer {
    val onVideoReady by EventDispatcher<Unit>()
    val onVideoError by EventDispatcher<Map<String, String>>()

    private val mainHandler = Handler(Looper.getMainLooper())
    private val glView = GLSurfaceView(context)
    private val frameAvailable = AtomicBoolean(false)
    private val renderFailureReported = AtomicBoolean(false)
    private val surfaceLock = Any()
    private val renderer = VideoRenderer()
    @Volatile private var rendererReady = false
    private var player: ExoPlayer? = null
    @Volatile private var inputSurfaceTexture: SurfaceTexture? = null
    @Volatile private var inputSurface: Surface? = null
    private var sourceUri: String? = null
    private var seekToken: String? = null
    private var seekPositionSeconds = 0.0
    private var trimStartTimeMs = 0L
    private var trimEndTimeMs: Long? = null
    private var isPlaying = false
    private var isMuted = true
    @Volatile private var videoWidth = 0
    @Volatile private var videoHeight = 0
    @Volatile private var videoRotationDegrees = 0
    private var frameWidth = 1.0
    private var frameHeight = 1.0
    private var transitionBlur = 0.0
    private var layerOpacity = 1.0
    private var flashOpacity = 0.0
    private var flashColor = floatArrayOf(1f, 1f, 1f, 1f)
    private var endFadeOpacity = 0.0
    private var wipeProgress: Double? = null
    private var cellRect = listOf(0.0, 0.0, 1.0, 1.0)
    private val trimLoopRunnable = object : Runnable {
        override fun run() {
            val activePlayer = player
            val trimEnd = trimEndTimeMs
            if (
                activePlayer?.isPlaying == true &&
                trimEnd != null &&
                trimEnd > trimStartTimeMs &&
                activePlayer.currentPosition >= trimEnd - 50
            ) {
                activePlayer.seekTo(trimStartTimeMs)
            }
            if (activePlayer?.isPlaying == true) {
                mainHandler.postDelayed(this, 40)
            }
        }
    }

    init {
        setBackgroundColor(android.graphics.Color.TRANSPARENT)
        glView.setEGLContextClientVersion(2)
        glView.setEGLConfigChooser(TranslucentEglConfigChooser())
        glView.holder.setFormat(PixelFormat.TRANSLUCENT)
        glView.setRenderer(this)
        glView.renderMode = GLSurfaceView.RENDERMODE_WHEN_DIRTY
        addView(
            glView,
            LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT),
        )
    }

    fun setSource(uri: String?) {
        val normalizedUri = uri?.takeIf { it.isNotBlank() }
        if (sourceUri == normalizedUri) return
        sourceUri = normalizedUri
        seekToken = null
        player?.let { activePlayer ->
            try {
                if (normalizedUri == null) {
                    activePlayer.stop()
                    activePlayer.clearMediaItems()
                } else {
                    activePlayer.setMediaItem(MediaItem.fromUri(normalizedUri))
                    activePlayer.prepare()
                    seekIfRequested(activePlayer)
                    activePlayer.playWhenReady = isPlaying
                }
            } catch (error: Throwable) {
                reportRenderFailure(error, "Unable to load video source.")
            }
        }
    }

    fun setPlaying(playing: Boolean) {
        isPlaying = playing
        player?.playWhenReady = playing
        mainHandler.removeCallbacks(trimLoopRunnable)
        if (playing && trimEndTimeMs != null) {
            mainHandler.post(trimLoopRunnable)
        }
    }

    fun setMuted(muted: Boolean) {
        isMuted = muted
        player?.volume = if (muted) 0f else 1f
    }

    fun setSeekPosition(seconds: Double) {
        seekPositionSeconds = max(0.0, seconds)
    }

    fun setSeekToken(token: String?) {
        if (token != null && token != seekToken) {
            seekToken = token
            player?.let(::seekIfRequested)
        }
    }

    fun setTrimRangeStart(seconds: Double) {
        trimStartTimeMs = (seconds.takeIf { it.isFinite() } ?: 0.0)
            .coerceAtLeast(0.0)
            .let { (it * 1_000.0).toLong() }
        updateTrimLoop()
    }

    fun setTrimRangeEnd(seconds: Double?) {
        trimEndTimeMs = seconds
            ?.takeIf { it.isFinite() && it * 1_000.0 > trimStartTimeMs }
            ?.let { (it * 1_000.0).toLong() }
        updateTrimLoop()
    }

    fun setColorMatrix(values: List<Double>?) {
        renderer.setColorMatrix(values)
        glView.requestRender()
    }

    fun setClipPath(config: Map<String, Any?>?) {
        renderer.setClipPath(config)
        glView.requestRender()
    }

    fun setObjectPosition(values: List<Double>?) {
        renderer.setObjectPosition(values)
        glView.requestRender()
    }

    fun setFilterType(value: String?) {
        renderer.setFilterType(value)
        glView.requestRender()
    }

    fun setFrameWidth(width: Double) {
        frameWidth = width.coerceAtLeast(1.0)
        updateBlur()
    }

    fun setFrameHeight(height: Double) {
        frameHeight = height.coerceAtLeast(1.0)
        updateBlur()
    }

    fun setBlur(value: Double) {
        transitionBlur = value.coerceAtLeast(0.0)
        updateBlur()
    }

    fun setOpacity(value: Double) {
        layerOpacity = value.coerceIn(0.0, 1.0)
        renderer.setOpacity(layerOpacity.toFloat())
        glView.requestRender()
    }

    fun setFlashColor(color: String?) {
        flashColor = parseCssColor(color ?: "#FFFFFF")
        renderer.setFlashColor(flashColor)
        glView.requestRender()
    }

    fun setFlashOpacity(opacity: Double) {
        flashOpacity = opacity.coerceIn(0.0, 1.0)
        renderer.setFlashOpacity(flashOpacity.toFloat())
        glView.requestRender()
    }

    fun setEndFadeOpacity(value: Double) {
        endFadeOpacity = value.coerceIn(0.0, 1.0)
        renderer.setEndFadeOpacity(endFadeOpacity.toFloat())
        glView.requestRender()
    }

    fun setFramedCardConfig(config: Map<String, Any?>?) {
        renderer.setFramedCardConfig(config)
        glView.requestRender()
    }

    fun setWipeProgress(progress: Double?) {
        wipeProgress = progress?.coerceIn(0.0, 150.0)
        renderer.setWipeProgress(wipeProgress?.toFloat(), cellRect)
        glView.requestRender()
    }

    fun setCellRect(rect: List<Double>?) {
        if (rect?.size != 4) return
        cellRect = rect
        renderer.setWipeProgress(wipeProgress?.toFloat(), cellRect)
        glView.requestRender()
    }

    private fun updateBlur() {
        renderer.setBlur(
            (transitionBlur / frameWidth).toFloat(),
            (transitionBlur / frameHeight).toFloat(),
        )
        glView.requestRender()
    }

    override fun onAttachedToWindow() {
        super.onAttachedToWindow()
        glView.onResume()
        ensurePlayer()
    }

    override fun onDetachedFromWindow() {
        rendererReady = false
        mainHandler.removeCallbacks(trimLoopRunnable)
        clearPlayer()
        glView.onPause()
        synchronized(surfaceLock) {
            val surface = inputSurface
            val surfaceTexture = inputSurfaceTexture
            inputSurface = null
            inputSurfaceTexture = null
            frameAvailable.set(false)
            try {
                surfaceTexture?.setOnFrameAvailableListener(null)
            } catch (_: Throwable) {
            }
            try {
                surface?.release()
            } catch (_: Throwable) {
            }
            try {
                surfaceTexture?.release()
            } catch (_: Throwable) {
            }
        }
        super.onDetachedFromWindow()
    }

    override fun onSurfaceCreated(gl: GL10?, config: EGLConfig?) {
        rendererReady = false
        renderFailureReported.set(false)
        try {
            renderer.onSurfaceCreated()
            val texture = renderer.createInputTexture()
            val surfaceTexture = SurfaceTexture(texture)
            val surface = Surface(surfaceTexture)
            synchronized(surfaceLock) {
                inputSurfaceTexture = surfaceTexture
                inputSurface = surface
            }
            surfaceTexture.setOnFrameAvailableListener {
                if (inputSurfaceTexture !== surfaceTexture) {
                    return@setOnFrameAvailableListener
                }
                frameAvailable.set(true)
                glView.requestRender()
            }
            rendererReady = true
            mainHandler.post {
                if (
                    isAttachedToWindow &&
                    inputSurface === surface &&
                    inputSurfaceTexture === surfaceTexture
                ) {
                    player?.setVideoSurface(surface)
                } else {
                    synchronized(surfaceLock) {
                        if (inputSurface === surface) {
                            inputSurface = null
                            inputSurfaceTexture = null
                        }
                    }
                    try {
                        surface.release()
                    } catch (_: Throwable) {
                    }
                    try {
                        surfaceTexture.release()
                    } catch (_: Throwable) {
                    }
                }
            }
        } catch (error: Throwable) {
            reportRenderFailure(
                error,
                "The device could not initialize the video renderer.",
            )
        }
    }

    override fun onSurfaceChanged(gl: GL10?, width: Int, height: Int) {
        if (!rendererReady) return
        try {
            renderer.onSurfaceChanged(width, height)
        } catch (error: Throwable) {
            reportRenderFailure(error, "Unable to resize video renderer.")
        }
    }

    override fun onDrawFrame(gl: GL10?) {
        if (!rendererReady) return
        try {
            synchronized(surfaceLock) {
                val surfaceTexture = inputSurfaceTexture ?: return
                if (frameAvailable.compareAndSet(true, false)) {
                    renderer.updateTexture(surfaceTexture)
                }
                renderer.drawFrame(videoWidth, videoHeight)
            }
        } catch (error: Throwable) {
            rendererReady = false
            reportRenderFailure(error, "Video frame rendering failed.")
        }
    }

    private fun reportRenderFailure(error: Throwable, fallbackMessage: String) {
        mainHandler.post {
            if (renderFailureReported.compareAndSet(false, true)) {
                onVideoError(
                    mapOf("message" to (error.message ?: fallbackMessage)),
                )
            }
        }
    }

    private fun ensurePlayer() {
        if (player != null) return
        try {
            val activePlayer = ExoPlayer.Builder(context.applicationContext).build()
            activePlayer.repeatMode =
                if (trimEndTimeMs == null) Player.REPEAT_MODE_ONE else Player.REPEAT_MODE_OFF
            activePlayer.volume = if (isMuted) 0f else 1f
            activePlayer.addListener(
                object : Player.Listener {
                    override fun onRenderedFirstFrame() {
                        onVideoReady(Unit)
                    }

                    override fun onVideoSizeChanged(videoSize: VideoSize) {
                        videoWidth = videoSize.width
                        videoHeight = videoSize.height
                        videoRotationDegrees = videoSize.unappliedRotationDegrees
                        glView.requestRender()
                    }

                    override fun onPlaybackStateChanged(playbackState: Int) {
                        if (
                            playbackState == Player.STATE_ENDED &&
                            isPlaying &&
                            trimEndTimeMs != null
                        ) {
                            activePlayer.seekTo(trimStartTimeMs)
                            activePlayer.playWhenReady = true
                            mainHandler.removeCallbacks(trimLoopRunnable)
                            mainHandler.post(trimLoopRunnable)
                        }
                    }

                    override fun onIsPlayingChanged(isPlayerPlaying: Boolean) {
                        mainHandler.removeCallbacks(trimLoopRunnable)
                        if (isPlayerPlaying && isPlaying && trimEndTimeMs != null) {
                            mainHandler.post(trimLoopRunnable)
                        }
                    }

                    override fun onPlayerError(error: PlaybackException) {
                        onVideoError(mapOf("message" to (error.message ?: "Video playback failed.")))
                    }
                },
            )
            player = activePlayer
            inputSurface?.let(activePlayer::setVideoSurface)
            sourceUri?.let { uri ->
                activePlayer.setMediaItem(MediaItem.fromUri(uri))
                activePlayer.prepare()
                seekIfRequested(activePlayer)
            }
            activePlayer.playWhenReady = isPlaying
            updateTrimLoop()
        } catch (error: Throwable) {
            reportRenderFailure(error, "Unable to initialize video player.")
        }
    }

    private fun clearPlayer() {
        mainHandler.removeCallbacks(trimLoopRunnable)
        val activePlayer = player ?: return
        player = null
        activePlayer.clearVideoSurface()
        activePlayer.release()
    }

    private fun updateTrimLoop() {
        player?.repeatMode =
            if (trimEndTimeMs == null) Player.REPEAT_MODE_ONE else Player.REPEAT_MODE_OFF
        mainHandler.removeCallbacks(trimLoopRunnable)
        if (isPlaying && trimEndTimeMs != null) {
            mainHandler.post(trimLoopRunnable)
        }
    }

    private fun seekIfRequested(activePlayer: ExoPlayer) {
        activePlayer.seekTo((seekPositionSeconds * 1_000.0).toLong())
    }

    private fun parseCssColor(value: String): FloatArray {
        val trimmed = value.trim()
        if (trimmed.equals("transparent", ignoreCase = true)) {
            return floatArrayOf(0f, 0f, 0f, 0f)
        }
        if (trimmed.startsWith("rgba(", ignoreCase = true) ||
            trimmed.startsWith("rgb(", ignoreCase = true)
        ) {
            val parts = trimmed
                .substringAfter('(')
                .substringBefore(')')
                .split(',')
                .mapNotNull { it.trim().toFloatOrNull() }
            if (parts.size >= 3) {
                return floatArrayOf(
                    (parts[0] / 255f).coerceIn(0f, 1f),
                    (parts[1] / 255f).coerceIn(0f, 1f),
                    (parts[2] / 255f).coerceIn(0f, 1f),
                    (parts.getOrNull(3) ?: 1f).coerceIn(0f, 1f),
                )
            }
        }

        val normalizedHex = if (trimmed.startsWith("#") && trimmed.length == 4) {
            "#${trimmed[1]}${trimmed[1]}${trimmed[2]}${trimmed[2]}${trimmed[3]}${trimmed[3]}"
        } else {
            trimmed
        }
        return try {
            val parsed = android.graphics.Color.parseColor(normalizedHex)
            floatArrayOf(
                android.graphics.Color.red(parsed) / 255f,
                android.graphics.Color.green(parsed) / 255f,
                android.graphics.Color.blue(parsed) / 255f,
                android.graphics.Color.alpha(parsed) / 255f,
            )
        } catch (_: Throwable) {
            floatArrayOf(1f, 1f, 1f, 1f)
        }
    }

    private class TranslucentEglConfigChooser : GLSurfaceView.EGLConfigChooser {
        override fun chooseConfig(egl: EGL10, display: EGLDisplay): EGLConfig {
            val candidates = listOf(
                intArrayOf(
                    EGL10.EGL_RENDERABLE_TYPE, 4,
                    EGL10.EGL_RED_SIZE, 8,
                    EGL10.EGL_GREEN_SIZE, 8,
                    EGL10.EGL_BLUE_SIZE, 8,
                    EGL10.EGL_ALPHA_SIZE, 8,
                    EGL10.EGL_DEPTH_SIZE, 16,
                    EGL10.EGL_NONE,
                ),
                intArrayOf(
                    EGL10.EGL_RENDERABLE_TYPE, 4,
                    EGL10.EGL_RED_SIZE, 8,
                    EGL10.EGL_GREEN_SIZE, 8,
                    EGL10.EGL_BLUE_SIZE, 8,
                    EGL10.EGL_ALPHA_SIZE, 8,
                    EGL10.EGL_NONE,
                ),
                intArrayOf(
                    EGL10.EGL_RENDERABLE_TYPE, 4,
                    EGL10.EGL_NONE,
                ),
            )
            val numConfig = IntArray(1)
            for (attribs in candidates) {
                if (!egl.eglChooseConfig(display, attribs, null, 0, numConfig)) continue
                val count = numConfig[0]
                if (count <= 0) continue
                val configs = arrayOfNulls<EGLConfig>(count)
                if (egl.eglChooseConfig(display, attribs, configs, count, numConfig)) {
                    configs.firstOrNull()?.let { return it }
                }
            }
            throw IllegalArgumentException("No EGL config chosen for FilteredVideoView")
        }
    }

    private inner class VideoRenderer {
        private val vertices: FloatBuffer = ByteBuffer
            .allocateDirect(16 * 4)
            .order(ByteOrder.nativeOrder())
            .asFloatBuffer()
            .apply {
                put(
                    floatArrayOf(
                        -1f, -1f, 0f, 1f,
                        1f, -1f, 1f, 1f,
                        -1f, 1f, 0f, 0f,
                        1f, 1f, 1f, 0f,
                    ),
                )
                position(0)
            }
        private var program = 0
        private var textureId = 0
        private var viewWidth = 1
        private var viewHeight = 1
        @Volatile private var colorMatrix = identityColorMatrix()
        @Volatile private var auraType = 0
        @Volatile private var blurOffsetX = 0f
        @Volatile private var blurOffsetY = 0f
        @Volatile private var opacity = 1f
        @Volatile private var flashColor = floatArrayOf(1f, 1f, 1f, 1f)
        @Volatile private var flashOpacity = 0f
        @Volatile private var endFadeOpacity = 0f
        @Volatile private var framedCardConfig: FloatArray? = null
        @Volatile private var borderColor = floatArrayOf(1f, 1f, 1f, 0.35f)
        @Volatile private var wipeProgress = -1f
        @Volatile private var cellRect = floatArrayOf(0f, 0f, 1f, 1f)
        @Volatile private var clipType = 0
        @Volatile private var clipRect = floatArrayOf(0f, 0f, 1f, 1f)
        @Volatile private var clipCircle = floatArrayOf(0.5f, 0.5f, 1f)
        @Volatile private var clipPoints = FloatArray(32)
        @Volatile private var clipPointCount = 0
        @Volatile private var cropOffset = floatArrayOf(0f, 0f)

        fun setColorMatrix(values: List<Double>?) {
            colorMatrix = if (values?.size == 20) {
                FloatArray(20) { values[it].toFloat() }
            } else {
                identityColorMatrix()
            }
        }

        fun setClipPath(config: Map<String, Any?>?) {
            clipType = 0
            if (config == null) return
            when (config["type"] as? String) {
                "polygon" -> {
                    val points = config["points"] as? List<*> ?: return
                    val parsed = FloatArray(32)
                    var count = 0
                    for (point in points) {
                        val pair = point as? List<*> ?: continue
                        if (pair.size != 2) continue
                        val x = (pair[0] as? Number)?.toFloat() ?: continue
                        val y = (pair[1] as? Number)?.toFloat() ?: continue
                        if (count >= 16) break
                        parsed[count * 2] = x / 100f
                        parsed[count * 2 + 1] = y / 100f
                        count += 1
                    }
                    if (count >= 3) {
                        clipType = 1
                        clipPoints = parsed
                        clipPointCount = count
                    }
                }
                "rect" -> {
                    val inset = config["inset"] as? Map<*, *> ?: return
                    val top = (inset["top"] as? Number)?.toFloat() ?: return
                    val right = (inset["right"] as? Number)?.toFloat() ?: return
                    val bottom = (inset["bottom"] as? Number)?.toFloat() ?: return
                    val left = (inset["left"] as? Number)?.toFloat() ?: return
                    clipType = 2
                    clipRect = floatArrayOf(
                        left / 100f,
                        top / 100f,
                        right / 100f,
                        bottom / 100f,
                    )
                }
                "circle" -> {
                    val radius = (config["radius"] as? Number)?.toFloat() ?: return
                    val cx = (config["cx"] as? Number)?.toFloat() ?: 50f
                    val cy = (config["cy"] as? Number)?.toFloat() ?: 50f
                    clipType = 3
                    clipCircle = floatArrayOf(cx / 100f, cy / 100f, radius)
                }
            }
        }

        fun setObjectPosition(values: List<Double>?) {
            cropOffset = if (values?.size == 2) {
                floatArrayOf(
                    values[0].toFloat() - 0.5f,
                    values[1].toFloat() - 0.5f,
                )
            } else {
                floatArrayOf(0f, 0f)
            }
        }

        fun setFilterType(value: String?) {
            auraType = when (value) {
                "emerald-aura" -> 1
                "crimson-noir" -> 2
                else -> 0
            }
        }

        fun setBlur(offsetX: Float, offsetY: Float) {
            blurOffsetX = offsetX
            blurOffsetY = offsetY
        }

        fun setOpacity(value: Float) {
            opacity = value.coerceIn(0f, 1f)
        }

        fun setFlashColor(color: FloatArray) {
            flashColor = color.copyOf()
        }

        fun setFlashOpacity(value: Float) {
            flashOpacity = value.coerceIn(0f, 1f)
        }

        fun setEndFadeOpacity(value: Float) {
            endFadeOpacity = value.coerceIn(0f, 1f)
        }

        fun setFramedCardConfig(config: Map<String, Any?>?) {
            if (config == null) {
                framedCardConfig = null
                return
            }

            val horizontalPadding =
                config["horizontalPaddingRatio"] as? Number ?: return
            val verticalPadding =
                config["verticalPaddingRatio"] as? Number ?: return
            val radius =
                config["cornerRadiusPerReferenceWidth"] as? Number ?: return
            val border =
                config["borderWidthPerReferenceWidth"] as? Number ?: return
            val backdropBlur =
                config["backdropBlurPerReferenceWidth"] as? Number ?: return
            val brightness = config["backdropBrightness"] as? Number ?: return
            val backdropScale = config["backdropScale"] as? Number ?: return

            framedCardConfig = floatArrayOf(
                horizontalPadding.toFloat(),
                verticalPadding.toFloat(),
                radius.toFloat(),
                border.toFloat(),
                backdropBlur.toFloat(),
                brightness.toFloat(),
                backdropScale.toFloat(),
            )
            borderColor = parseCssColor(
                config["borderColor"] as? String ?: "#FFFFFF",
            )
        }

        fun setWipeProgress(progress: Float?, rect: List<Double>) {
            wipeProgress = progress ?: -1f
            if (rect.size == 4) {
                cellRect = FloatArray(4) { rect[it].toFloat() }
            }
        }

        fun onSurfaceCreated() {
            val vertexShader = compileShader(
                GLES20.GL_VERTEX_SHADER,
                """
                attribute vec4 aPosition;
                attribute vec2 aTextureCoord;
                uniform mat4 uTextureMatrix;
                uniform vec2 uCrop;
                uniform vec2 uCropOffset;
                uniform float uRotation;
                varying vec2 vTextureCoord;
                varying vec2 vPosition;

                void main() {
                    gl_Position = aPosition;
                    vec2 oriented = aTextureCoord;
                    if (uRotation > 0.5 && uRotation < 1.5) {
                        oriented = vec2(oriented.y, 1.0 - oriented.x);
                    } else if (uRotation > 1.5 && uRotation < 2.5) {
                        oriented = vec2(1.0 - oriented.x, 1.0 - oriented.y);
                    } else if (uRotation > 2.5) {
                        oriented = vec2(1.0 - oriented.y, oriented.x);
                    }
                    vec2 cropped =
                        (oriented - vec2(0.5)) * uCrop +
                        vec2(0.5) +
                        uCropOffset * (vec2(1.0) - uCrop);
                    vTextureCoord = (uTextureMatrix * vec4(cropped, 0.0, 1.0)).xy;
                    vPosition = vec2(
                        (aPosition.x + 1.0) * 0.5,
                        (1.0 - aPosition.y) * 0.5
                    );
                }
                """.trimIndent(),
            )
            val fragmentShader = compileShader(
                GLES20.GL_FRAGMENT_SHADER,
                """
                #extension GL_OES_EGL_image_external : require
                precision mediump float;
                uniform samplerExternalOES uTexture;
                uniform mat4 uColorMatrix;
                uniform vec4 uColorOffset;
                uniform vec2 uBlurOffset;
                uniform vec2 uBackdropBlurOffset;
                uniform vec2 uFrameSize;
                uniform vec4 uCardRect;
                uniform float uCardRadius;
                uniform float uCardBorderWidth;
                uniform float uBackdropBrightness;
                uniform float uBackdropScale;
                uniform vec4 uBorderColor;
                uniform int uFramedCard;
                uniform int uWipeEnabled;
                uniform float uWipeProgress;
                uniform vec4 uCellRect;
                uniform int uAuraType;
                uniform vec4 uFlashColor;
                uniform float uFlashOpacity;
                uniform float uEndFadeOpacity;
                uniform float uOpacity;
                uniform int uClipType;
                uniform vec4 uClipRect;
                uniform vec3 uClipCircle;
                uniform vec2 uClipPoints[16];
                uniform int uClipPointCount;
                varying vec2 vTextureCoord;
                varying vec2 vPosition;

                vec4 sampleBlur(vec2 uv, vec2 blur) {
                    return
                        texture2D(uTexture, uv) * 0.25 +
                        texture2D(uTexture, uv + vec2(blur.x, 0.0)) * 0.125 +
                        texture2D(uTexture, uv - vec2(blur.x, 0.0)) * 0.125 +
                        texture2D(uTexture, uv + vec2(0.0, blur.y)) * 0.125 +
                        texture2D(uTexture, uv - vec2(0.0, blur.y)) * 0.125 +
                        texture2D(uTexture, uv + blur) * 0.0625 +
                        texture2D(uTexture, uv - blur) * 0.0625 +
                        texture2D(uTexture, uv + vec2(blur.x, -blur.y)) * 0.0625 +
                        texture2D(uTexture, uv + vec2(-blur.x, blur.y)) * 0.0625;
                }

                vec4 sampleWithBlur(vec2 uv, vec2 blur) {
                    if (max(blur.x, blur.y) < 0.00001) {
                        return texture2D(uTexture, uv);
                    }
                    return sampleBlur(uv, blur);
                }

                vec4 applyColorMatrix(vec4 color) {
                    return uColorMatrix * color + uColorOffset;
                }

                vec2 clipPoint(int index) {
                    if (index == 0) return uClipPoints[0];
                    if (index == 1) return uClipPoints[1];
                    if (index == 2) return uClipPoints[2];
                    if (index == 3) return uClipPoints[3];
                    if (index == 4) return uClipPoints[4];
                    if (index == 5) return uClipPoints[5];
                    if (index == 6) return uClipPoints[6];
                    if (index == 7) return uClipPoints[7];
                    if (index == 8) return uClipPoints[8];
                    if (index == 9) return uClipPoints[9];
                    if (index == 10) return uClipPoints[10];
                    if (index == 11) return uClipPoints[11];
                    if (index == 12) return uClipPoints[12];
                    if (index == 13) return uClipPoints[13];
                    if (index == 14) return uClipPoints[14];
                    return uClipPoints[15];
                }

                bool pointInPolygon(vec2 point) {
                    bool inside = false;
                    for (int i = 0; i < 16; i++) {
                        if (i >= uClipPointCount) {
                            break;
                        }
                        int next = i + 1;
                        if (next >= uClipPointCount) {
                            next = 0;
                        }
                        vec2 a = clipPoint(i);
                        vec2 b = clipPoint(next);
                        if (
                            (a.y > point.y) != (b.y > point.y) &&
                            point.x < (
                                (b.x - a.x) *
                                (point.y - a.y) /
                                (b.y - a.y) +
                                a.x
                            )
                        ) {
                            inside = !inside;
                        }
                    }
                    return inside;
                }

                vec4 auraAt(float radius) {
                    if (uAuraType == 1) {
                        float amount = clamp((radius - 0.35) / 0.65, 0.0, 1.0);
                        return vec4(
                            mix(vec3(16.0, 185.0, 129.0) / 255.0,
                                vec3(6.0, 78.0, 59.0) / 255.0,
                                amount),
                            mix(0.06, 0.52, amount)
                        );
                    }
                    float amount = clamp((radius - 0.30) / 0.70, 0.0, 1.0);
                    return vec4(
                        mix(vec3(220.0, 38.0, 38.0) / 255.0,
                            vec3(69.0, 10.0, 10.0) / 255.0,
                            amount),
                        mix(0.08, 0.55, amount)
                    );
                }

                void main() {
                    if (uClipType == 1 && !pointInPolygon(vPosition)) {
                        discard;
                    }
                    if (
                        uClipType == 2 &&
                        (
                            vPosition.x < uClipRect.x ||
                            vPosition.x > 1.0 - uClipRect.z ||
                            vPosition.y < uClipRect.y ||
                            vPosition.y > 1.0 - uClipRect.w
                        )
                    ) {
                        discard;
                    }
                    if (uClipType == 3) {
                        vec2 circlePosition =
                            uClipCircle.xy * uFrameSize;
                        float circleRadius =
                            uClipCircle.z * 0.01 *
                            min(uFrameSize.x, uFrameSize.y);
                        if (
                            length(vPosition * uFrameSize - circlePosition) >
                            circleRadius
                        ) {
                            discard;
                        }
                    }
                    if (uWipeEnabled == 1) {
                        vec2 framePosition =
                            uCellRect.xy + vPosition * uCellRect.zw;
                        float topEdge = uWipeProgress / 100.0;
                        float bottomEdge = (uWipeProgress - 50.0) / 100.0;
                        float revealEdge = mix(
                            topEdge,
                            bottomEdge,
                            framePosition.y
                        );
                        if (framePosition.x > revealEdge) {
                            gl_FragColor = vec4(0.0);
                            return;
                        }
                    }

                    vec4 color;
                    if (uFramedCard == 1) {
                        vec4 backdrop = applyColorMatrix(
                            sampleWithBlur(
                                (vTextureCoord - vec2(0.5)) / uBackdropScale +
                                    vec2(0.5),
                                uBackdropBlurOffset + uBlurOffset
                            )
                        );
                        backdrop.rgb *= uBackdropBrightness;

                        vec2 pixelPosition = vPosition * uFrameSize;
                        vec2 cardOrigin = uCardRect.xy * uFrameSize;
                        vec2 cardSize = uCardRect.zw * uFrameSize;
                        vec2 cardCenter = cardOrigin + cardSize * 0.5;
                        vec2 roundedDistance = abs(pixelPosition - cardCenter) -
                            (cardSize * 0.5 - vec2(uCardRadius));
                        float distanceToCard =
                            length(max(roundedDistance, vec2(0.0))) +
                            min(max(roundedDistance.x, roundedDistance.y), 0.0) -
                            uCardRadius;

                        color = distanceToCard <= 0.0
                            ? applyColorMatrix(texture2D(uTexture, vTextureCoord))
                            : backdrop;

                        if (
                            distanceToCard <= 0.0 &&
                            distanceToCard >= -uCardBorderWidth
                        ) {
                            color = mix(color, uBorderColor, uBorderColor.a);
                        }
                    } else {
                        color = applyColorMatrix(
                            sampleWithBlur(vTextureCoord, uBlurOffset)
                        );
                    }

                    if (uAuraType != 0) {
                        vec2 framePosition =
                            uCellRect.xy + vPosition * uCellRect.zw;
                        float radius = length(
                            (framePosition - vec2(0.5)) * uFrameSize
                        ) / (length(uFrameSize) * 0.5);
                        vec4 aura = auraAt(radius);
                        if (uAuraType == 1) {
                            color.rgb = 1.0 -
                                (1.0 - color.rgb) *
                                (1.0 - aura.rgb * aura.a);
                        } else {
                            color.rgb = mix(color.rgb, aura.rgb, aura.a);
                        }
                    }
                    color.rgb = mix(
                        color.rgb,
                        uFlashColor.rgb,
                        uFlashOpacity * uFlashColor.a
                    );
                    color.rgb = mix(
                        color.rgb,
                        vec3(0.0),
                        uEndFadeOpacity
                    );
                    color.a *= uOpacity;
                    gl_FragColor = color;
                }
                """.trimIndent(),
            )

            program = GLES20.glCreateProgram().also { createdProgram ->
                GLES20.glAttachShader(createdProgram, vertexShader)
                GLES20.glAttachShader(createdProgram, fragmentShader)
                GLES20.glLinkProgram(createdProgram)
            }
            GLES20.glDeleteShader(vertexShader)
            GLES20.glDeleteShader(fragmentShader)

            val linkStatus = IntArray(1)
            GLES20.glGetProgramiv(program, GLES20.GL_LINK_STATUS, linkStatus, 0)
            check(linkStatus[0] == GLES20.GL_TRUE) {
                "Unable to link filtered video shader."
            }

        }

        fun createInputTexture(): Int {
            val textures = IntArray(1)
            GLES20.glGenTextures(1, textures, 0)
            textureId = textures[0]
            GLES20.glBindTexture(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, textureId)
            GLES20.glTexParameteri(
                GLES11Ext.GL_TEXTURE_EXTERNAL_OES,
                GLES20.GL_TEXTURE_MIN_FILTER,
                GLES20.GL_LINEAR,
            )
            GLES20.glTexParameteri(
                GLES11Ext.GL_TEXTURE_EXTERNAL_OES,
                GLES20.GL_TEXTURE_MAG_FILTER,
                GLES20.GL_LINEAR,
            )
            GLES20.glTexParameteri(
                GLES11Ext.GL_TEXTURE_EXTERNAL_OES,
                GLES20.GL_TEXTURE_WRAP_S,
                GLES20.GL_CLAMP_TO_EDGE,
            )
            GLES20.glTexParameteri(
                GLES11Ext.GL_TEXTURE_EXTERNAL_OES,
                GLES20.GL_TEXTURE_WRAP_T,
                GLES20.GL_CLAMP_TO_EDGE,
            )
            return textureId
        }

        fun onSurfaceChanged(width: Int, height: Int) {
            viewWidth = width.coerceAtLeast(1)
            viewHeight = height.coerceAtLeast(1)
            GLES20.glViewport(0, 0, viewWidth, viewHeight)
        }

        fun updateTexture(texture: SurfaceTexture) {
            texture.updateTexImage()
        }

        fun drawFrame(
            sourceWidth: Int,
            sourceHeight: Int,
        ) {
            GLES20.glClearColor(0f, 0f, 0f, 0f)
            GLES20.glClear(GLES20.GL_COLOR_BUFFER_BIT)
            if (program == 0 || textureId == 0 || sourceWidth <= 0 || sourceHeight <= 0) {
                return
            }

            GLES20.glUseProgram(program)
            GLES20.glActiveTexture(GLES20.GL_TEXTURE0)
            GLES20.glBindTexture(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, textureId)
            val position = GLES20.glGetAttribLocation(program, "aPosition")
            val textureCoordinate = GLES20.glGetAttribLocation(program, "aTextureCoord")
            vertices.position(0)
            GLES20.glEnableVertexAttribArray(position)
            GLES20.glVertexAttribPointer(position, 2, GLES20.GL_FLOAT, false, 16, vertices)
            vertices.position(2)
            GLES20.glEnableVertexAttribArray(textureCoordinate)
            GLES20.glVertexAttribPointer(
                textureCoordinate,
                2,
                GLES20.GL_FLOAT,
                false,
                16,
                vertices,
            )

            val textureMatrix = FloatArray(16)
            inputSurfaceTexture?.getTransformMatrix(textureMatrix)
            GLES20.glUniformMatrix4fv(
                GLES20.glGetUniformLocation(program, "uTextureMatrix"),
                1,
                false,
                textureMatrix,
                0,
            )
            val rotated = videoRotationDegrees % 180 != 0
            val displayWidth = if (rotated) sourceHeight else sourceWidth
            val displayHeight = if (rotated) sourceWidth else sourceHeight
            val viewRatio = viewWidth.toFloat() / viewHeight
            val sourceRatio = displayWidth.toFloat() / displayHeight
            val rotationQuarterTurns = (videoRotationDegrees / 90) % 4
            GLES20.glUniform1f(
                GLES20.glGetUniformLocation(program, "uRotation"),
                rotationQuarterTurns.toFloat(),
            )
            val crop = if (sourceRatio > viewRatio) {
                floatArrayOf(viewRatio / sourceRatio, 1f)
            } else {
                floatArrayOf(1f, sourceRatio / viewRatio)
            }
            GLES20.glUniform2fv(
                GLES20.glGetUniformLocation(program, "uCrop"),
                1,
                crop,
                0,
            )
            GLES20.glUniform2fv(
                GLES20.glGetUniformLocation(program, "uCropOffset"),
                1,
                cropOffset,
                0,
            )
            GLES20.glUniform1i(
                GLES20.glGetUniformLocation(program, "uClipType"),
                clipType,
            )
            GLES20.glUniform4fv(
                GLES20.glGetUniformLocation(program, "uClipRect"),
                1,
                clipRect,
                0,
            )
            GLES20.glUniform3fv(
                GLES20.glGetUniformLocation(program, "uClipCircle"),
                1,
                clipCircle,
                0,
            )
            GLES20.glUniform1i(
                GLES20.glGetUniformLocation(program, "uClipPointCount"),
                clipPointCount,
            )
            if (clipPointCount > 0) {
                GLES20.glUniform2fv(
                    GLES20.glGetUniformLocation(program, "uClipPoints"),
                    clipPointCount,
                    clipPoints,
                    0,
                )
            }

            val matrix = colorMatrix
            val matrixColumnMajor = floatArrayOf(
                matrix[0], matrix[5], matrix[10], matrix[15],
                matrix[1], matrix[6], matrix[11], matrix[16],
                matrix[2], matrix[7], matrix[12], matrix[17],
                matrix[3], matrix[8], matrix[13], matrix[18],
            )
            val offsets = floatArrayOf(matrix[4], matrix[9], matrix[14], matrix[19])
            GLES20.glUniformMatrix4fv(
                GLES20.glGetUniformLocation(program, "uColorMatrix"),
                1,
                false,
                matrixColumnMajor,
                0,
            )
            GLES20.glUniform4fv(
                GLES20.glGetUniformLocation(program, "uColorOffset"),
                1,
                offsets,
                0,
            )
            GLES20.glUniform2f(
                GLES20.glGetUniformLocation(program, "uBlurOffset"),
                blurOffsetX,
                blurOffsetY,
            )
            val currentWipe = wipeProgress
            GLES20.glUniform1i(
                GLES20.glGetUniformLocation(program, "uWipeEnabled"),
                if (currentWipe < 0f) 0 else 1,
            )
            GLES20.glUniform1f(
                GLES20.glGetUniformLocation(program, "uWipeProgress"),
                currentWipe,
            )
            GLES20.glUniform4fv(
                GLES20.glGetUniformLocation(program, "uCellRect"),
                1,
                cellRect,
                0,
            )
            GLES20.glUniform1i(
                GLES20.glGetUniformLocation(program, "uAuraType"),
                auraType,
            )
            GLES20.glUniform2f(
                GLES20.glGetUniformLocation(program, "uFrameSize"),
                viewWidth.toFloat(),
                viewHeight.toFloat(),
            )

            val cardConfig = framedCardConfig
            if (cardConfig == null) {
                GLES20.glUniform1i(
                    GLES20.glGetUniformLocation(program, "uFramedCard"),
                    0,
                )
            } else {
                val horizontalPadding = cardConfig[0]
                val verticalPadding = cardConfig[1]
                GLES20.glUniform1i(
                    GLES20.glGetUniformLocation(program, "uFramedCard"),
                    1,
                )
                GLES20.glUniform4f(
                    GLES20.glGetUniformLocation(program, "uCardRect"),
                    horizontalPadding,
                    verticalPadding,
                    1f - 2f * horizontalPadding,
                    1f - 2f * verticalPadding,
                )
                GLES20.glUniform1f(
                    GLES20.glGetUniformLocation(program, "uCardRadius"),
                    cardConfig[2] * viewWidth,
                )
                GLES20.glUniform1f(
                    GLES20.glGetUniformLocation(program, "uCardBorderWidth"),
                    cardConfig[3] * viewWidth,
                )
                val backdropBlur = cardConfig[4]
                GLES20.glUniform2f(
                    GLES20.glGetUniformLocation(program, "uBackdropBlurOffset"),
                    backdropBlur,
                    backdropBlur * frameWidth.toFloat() / frameHeight.toFloat(),
                )
                GLES20.glUniform1f(
                    GLES20.glGetUniformLocation(program, "uBackdropBrightness"),
                    cardConfig[5],
                )
                GLES20.glUniform1f(
                    GLES20.glGetUniformLocation(program, "uBackdropScale"),
                    cardConfig[6],
                )
                GLES20.glUniform4fv(
                    GLES20.glGetUniformLocation(program, "uBorderColor"),
                    1,
                    borderColor,
                    0,
                )
            }
            GLES20.glUniform1f(
                GLES20.glGetUniformLocation(program, "uOpacity"),
                opacity,
            )
            GLES20.glUniform4fv(
                GLES20.glGetUniformLocation(program, "uFlashColor"),
                1,
                flashColor,
                0,
            )
            GLES20.glUniform1f(
                GLES20.glGetUniformLocation(program, "uFlashOpacity"),
                flashOpacity,
            )
            GLES20.glUniform1f(
                GLES20.glGetUniformLocation(program, "uEndFadeOpacity"),
                endFadeOpacity,
            )
            GLES20.glUniform1i(
                GLES20.glGetUniformLocation(program, "uTexture"),
                0,
            )
            GLES20.glDrawArrays(GLES20.GL_TRIANGLE_STRIP, 0, 4)
            GLES20.glDisableVertexAttribArray(position)
            GLES20.glDisableVertexAttribArray(textureCoordinate)
        }

        private fun compileShader(type: Int, source: String): Int {
            val shader = GLES20.glCreateShader(type)
            GLES20.glShaderSource(shader, source)
            GLES20.glCompileShader(shader)
            val compileStatus = IntArray(1)
            GLES20.glGetShaderiv(shader, GLES20.GL_COMPILE_STATUS, compileStatus, 0)
            if (compileStatus[0] != GLES20.GL_TRUE) {
                val message = GLES20.glGetShaderInfoLog(shader)
                GLES20.glDeleteShader(shader)
                error("Filtered video shader compilation failed: $message")
            }
            return shader
        }

    }

    private companion object {
        fun identityColorMatrix() = floatArrayOf(
            1f, 0f, 0f, 0f, 0f,
            0f, 1f, 0f, 0f, 0f,
            0f, 0f, 1f, 0f, 0f,
            0f, 0f, 0f, 1f, 0f,
        )
    }
}
