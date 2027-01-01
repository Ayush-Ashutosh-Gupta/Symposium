package com.aagstudios.symposium.domain

import android.content.Context
import android.content.SharedPreferences
import java.io.IOException

/** Storage layer for persisting BoardData to local storage.
 *  Uses SharedPreferences with JSON serialization via BoardCodec.
 */
object BoardStorage {

    private const val PREFS_NAME = "symposium_board_state"
    private const val KEY_BOARD_DATA = "board_data"

    /** Read the board data from local storage, or return a new empty board */
    fun readBoard(context: Context): BoardData {
        val sharedPref = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val json = sharedPref.getString(KEY_BOARD_DATA, null)
        return if (json != null) BoardCodec.decode(json) else BoardData()
    }

    /** Write the board data to local storage */
    fun writeBoard(context: Context, board: BoardData) {
        val sharedPref = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val editor = sharedPref.edit()
        val json = BoardCodec.encode(board)
        editor.putString(KEY_BOARD_DATA, json)
        editor.apply()
    }

    /** Clear the stored board data (e.g., for guest mode reset) */
    fun clearBoard(context: Context) {
        val sharedPref = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val editor = sharedPref.edit()
        editor.remove(KEY_BOARD_DATA)
        editor.apply()
    }

    /** Check if there is existing board data in storage */
    fun hasBoard(context: Context): Boolean {
        val sharedPref = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        return sharedPref.contains(KEY_BOARD_DATA)
    }
}