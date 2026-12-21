package com.aagstudios.symposium.ui.profile

import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.scaleIn
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.wrapContentHeight
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.aagstudios.symposium.ui.SymposiumRootViewModel
import com.aagstudios.symposium.ui.components.GlassCard
import com.aagstudios.symposium.ui.components.LocalReduceMotion
import com.aagstudios.symposium.ui.components.PrimaryButton
import com.aagstudios.symposium.ui.components.SecondaryButton
import com.aagstudios.symposium.ui.theme.SymposiumTheme
import com.aagstudios.symposium.ui.theme.Type

private data class OnboardingStep(val title: String, val body: String)

private val ONBOARDING_STEPS = listOf(
    OnboardingStep("What Symposium is", "Symposium keeps your observations, self-observations, connections and self-strings in one personal workspace."),
    OnboardingStep("Observations", "Write an observation and Symposium-AI prepares Stage 1 and a hidden Stage 2. Reveal Stage 2 when you are ready."),
    OnboardingStep("Symposium-AI", "Use the study guide and helper chats for step-by-step help. Your data stays yours."),
)

@Composable
fun OnboardingOverlay(
    vm: SymposiumRootViewModel,
    onFinish: () -> Unit,
) {
    val c = SymposiumTheme.colors
    var step by remember { mutableIntStateOf(0) }
    val reduceMotion = LocalReduceMotion.current
    var shown by remember { mutableStateOf(reduceMotion) }
    LaunchedEffect(Unit) { if (!reduceMotion) shown = true }

    BackHandler(onBack = {
        vm.markOnboardingSeen()
        onFinish()
    })

    AnimatedVisibility(
        visible = shown,
        enter = fadeIn(tween(220)) + scaleIn(initialScale = 0.96f, animationSpec = tween(240)),
    ) {
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(Color.Black.copy(alpha = 0.55f)),
            contentAlignment = Alignment.Center,
        ) {
            GlassCard(
                modifier = Modifier
                    .widthIn(max = 420.dp)
                    .wrapContentHeight()
                    .padding(horizontal = 24.dp),
                strong = true,
                contentPadding = androidx.compose.foundation.layout.PaddingValues(24.dp),
            ) {
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Box(
                        modifier = Modifier
                            .size(108.dp),
                        contentAlignment = Alignment.Center,
                    ) {
                        Box(
                            modifier = Modifier
                                .size(84.dp)
                                .clip(CircleShape)
                                .background(c.accentSoft)
                                .border(1.5.dp, c.glassHighlight.copy(alpha = 0.7f), CircleShape),
                        )
                        Box(
                            modifier = Modifier
                                .align(Alignment.TopEnd)
                                .size(46.dp)
                                .clip(RoundedCornerShape(14.dp))
                                .background(c.entityConnection.copy(alpha = 0.35f))
                                .border(1.dp, c.borderStrong, RoundedCornerShape(14.dp)),
                        )
                        Box(
                            modifier = Modifier
                                .align(Alignment.BottomStart)
                                .size(34.dp)
                                .clip(CircleShape)
                                .background(c.glassHighlight.copy(alpha = 0.35f))
                                .border(1.dp, c.borderStrong, CircleShape),
                        )
                    }
                    Spacer(Modifier.height(14.dp))
                    Text("Welcome to Symposium", style = Type.title, color = c.text, textAlign = TextAlign.Center)
                    Spacer(Modifier.height(6.dp))
                    Text(ONBOARDING_STEPS[step].title, style = Type.bodyStrong, color = c.accent, textAlign = TextAlign.Center)
                    Spacer(Modifier.height(8.dp))
                    Text(ONBOARDING_STEPS[step].body, style = Type.body, color = c.mutedText, textAlign = TextAlign.Center)
                    Spacer(Modifier.height(16.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        for (i in ONBOARDING_STEPS.indices) {
                            Box(
                                modifier = Modifier
                                    .size(if (i == step) 10.dp else 7.dp)
                                    .clip(CircleShape)
                                    .background(if (i == step) c.accent else c.mutedText.copy(alpha = 0.4f)),
                            )
                        }
                    }
                    Spacer(Modifier.height(18.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxWidth()) {
                        SecondaryButton(
                            text = "Skip",
                            onClick = {
                                vm.markOnboardingSeen()
                                onFinish()
                            },
                            modifier = Modifier.weight(1f).height(48.dp),
                        )
                        PrimaryButton(
                            text = if (step == ONBOARDING_STEPS.lastIndex) "Start" else "Next",
                            onClick = {
                                if (step == ONBOARDING_STEPS.lastIndex) {
                                    vm.markOnboardingSeen()
                                    onFinish()
                                } else {
                                    step++
                                }
                            },
                            modifier = Modifier.weight(1f).height(48.dp),
                        )
                    }
                }
            }
        }
    }
}