package com.aagstudios.symposium.ui.components

import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.captureToImage
import androidx.compose.ui.graphics.asAndroidBitmap
import com.aagstudios.symposium.ui.theme.SymposiumThemeHost
import com.aagstudios.symposium.ui.theme.ThemePresets
import org.junit.Rule
import org.junit.Test

class GlassTextFieldPlaceholderTest {
    @get:Rule
    val composeTestRule = createComposeRule()

    @Test
    fun placeholderExistsAndHasContrast() {
        val preset = ThemePresets.byId("cobalt-dusk")
        composeTestRule.setContent {
            SymposiumThemeHost(preset) {
                GlassTextField(
                    label = "SEARCH THIS LIST",
                    value = "",
                    onValueChange = {},
                    placeholder = "Search observations",
                )
            }
        }
        val node = composeTestRule.onNodeWithText("Search observations")
        node.assertIsDisplayed()
        val image = node.captureToImage()
        // The placeholder must produce pixels that differ from the field background.
        var minLum = 1f
        var maxLum = 0f
        for (x in 0 until image.width step 4) {
            for (y in 0 until image.height step 4) {
                val c = image.asAndroidBitmap().getPixel(x, y)
                val lum = (0.2126f * ((c shr 16) and 0xFF) +
                    0.7152f * ((c shr 8) and 0xFF) +
                    0.0722f * (c and 0xFF)) / 255f
                if (lum < minLum) minLum = lum
                if (lum > maxLum) maxLum = lum
            }
        }
        org.junit.Assert.assertTrue("Placeholder lacks contrast", maxLum - minLum > 0.25f)
    }
}
