package com.aagstudios.symposium.ui.theme

import org.junit.Test

class DebugOklchTest {

  @Test
  fun debugWhite() {
    // L=100, C=0, H=0 -> should give pure white
    // After OKLCH->OKLab: l_=1, m_=1, s_=1
    // After cube: lLin=1, mLin=1, sLin=1
    // XYZ should be the D65 white point: (0.95047, 1.0, 1.08883)
    
    val lLin = 1.0
    val mLin = 1.0
    val sLin = 1.0
    
    // The OKLab -> XYZ matrix - check: when L=M=S=1, result should be D65 white
    val x = 0.4122214708 * lLin + 0.5363307304 * mLin + 0.0514475427 * sLin
    val y = 0.2119034388 * lLin + 0.6806995415 * mLin + 0.1728222196 * sLin
    val z = 0.0883024615 * lLin + 0.2817188376 * mLin + 0.6243914682 * sLin
    
    println("XYZ with L=M=S=1:")
    println("  x=$x (expected ~0.95047 for D65)")
    println("  y=$y (expected 1.0)")
    println("  z=$z (expected ~1.08883)")
    
    // The scaling should map D65 to (1,1,1) in sRGB
    // Scale factors: 1/0.95047, 1/1.0, 1/1.08883
    val xr = 1.0 / 0.95047
    val yr = 1.0 / 1.0
    val zr = 1.0 / 1.08883
    
    val rLinear = x * xr
    val gLinear = y * yr
    val bLinear = z * zr
    
    println("\nAfter scaling:")
    println("  rLinear=$rLinear (should be ~1.0)")
    println("  gLinear=$gLinear (should be ~1.0)")
    println("  bLinear=$bLinear (should be ~1.0)")
    
    // sRGB OETF
    fun toScrgb(c: Double): Double = if (c > 0.0031308) {
      1.055 * Math.pow(c, 1.0 / 2.4) - 0.055
    } else {
      c * 12.92
    }
    
    val rRaw = toScrgb(rLinear)
    val gRaw = toScrgb(gLinear)
    val bRaw = toScrgb(bLinear)
    
    println("\nAfter OETF:")
    println("  rRaw=$rRaw (should be ~1.0)")
    println("  gRaw=$gRaw (should be ~1.0)")
    println("  bRaw=$bRaw (should be ~1.0)")
    
    val rRaw2 = rRaw * 255.0
    val gRaw2 = gRaw * 255.0
    val bRaw2 = bRaw * 255.0
    
    println("\nIn 0-255:")
    println("  rRaw2=$rRaw2 (should be 255)")
    println("  gRaw2=$gRaw2 (should be 255)")
    println("  bRaw2=$bRaw2 (should be 255)")
  }
  
  @Test
  fun debugWithCorrectMatrix() {
    // Let's try with a different matrix approach
    // If L=M=S=1 should give XYZ = (0.95047, 1.0, 1.08883), 
    // then the matrix should be scaled accordingly.
    // Currently: x=1.0, y=1.0654, z=0.9944
    // We need to divide by these values to get the white point right
    
    val lLin = 1.0
    val mLin = 1.0
    val sLin = 1.0
    
    // Current matrix gives (1.0, 1.0654, 0.9944)
    // To get (0.95047, 1.0, 1.08883), we need to multiply by:
    // 0.95047/1.0 = 0.95047 for X
    // 1.0/1.0654 = 0.9386 for Y  
    // 1.08883/0.9944 = 1.0949 for Z
    
    // Alternative: just scale the matrix coefficients
    val x = 0.4122214708 * lLin * 0.95047 + 0.5363307304 * mLin * 0.95047 + 0.0514475427 * sLin * 0.95047
    val y = 0.2119034388 * lLin * (1.0/1.0654) + 0.6806995415 * mLin * (1.0/1.0654) + 0.1728222196 * sLin * (1.0/1.0654)
    val z = 0.0883024615 * lLin * (1.08883/0.9944) + 0.2817188376 * mLin * (1.08883/0.9944) + 0.6243914682 * sLin * (1.08883/0.9944)
    
    println("Scaled XYZ with L=M=S=1:")
    println("  x=$x (expected 0.95047)")
    println("  y=$y (expected 1.0)")
    println("  z=$z (expected 1.08883)")
  }
}
