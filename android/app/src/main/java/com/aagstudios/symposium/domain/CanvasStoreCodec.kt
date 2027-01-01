object CanvasStoreCodec {
    fun snap(value: Float): Float {
        return Math.round(value * 100.0) / 100.0f
    }
}