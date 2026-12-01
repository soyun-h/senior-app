package com.allitcare.android

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.util.UUID

internal object AlarmActions {
    private fun prefs(context: Context) = context.getSharedPreferences("allit-alarm-actions-v1", Context.MODE_PRIVATE)

    @Synchronized
    fun all(context: Context): JSONArray = JSONArray(prefs(context).getString("items", "[]") ?: "[]")

    fun wasSkipped(context: Context, alarm: Occurrence): Boolean =
        prefs(context).getLong("skipped:${alarm.id}", 0) == alarm.due

    @Synchronized
    fun add(context: Context, id: String, date: String, action: String, due: Long, character: String = "char1") {
        val events = all(context)
        events.put(JSONObject().put("key", UUID.randomUUID().toString()).put("id", id).put("date", date).put("action", action)
            .put("due", due).put("character", character))
        val edit = prefs(context).edit().putString("items", events.toString())
        if (action == "skip") edit.putLong("skipped:$id", due)
        check(edit.commit())
    }

    @Synchronized
    fun resolveCall(context: Context, key: String, decision: String) {
        require(decision == "photo" || decision == "skip")
        val events = all(context)
        val remaining = JSONArray()
        val edit = prefs(context).edit()
        var found = false
        for (index in 0 until events.length()) {
            val event = events.getJSONObject(index)
            if (event.optString("key") != key) remaining.put(event)
            else {
                val current = event.getString("action")
                check(current == "call" || current == decision)
                found = true
                if (decision == "photo") remaining.put(event.put("action", decision))
                else edit.putLong("skipped:${event.getString("id")}", event.getLong("due"))
            }
        }
        if (found) check(edit.putString("items", remaining.toString()).commit())
        else check(decision == "skip")
    }

    @Synchronized
    fun remove(context: Context, key: String) {
        val events = all(context)
        val remaining = JSONArray()
        for (index in 0 until events.length()) events.getJSONObject(index).takeIf { it.optString("key") != key }?.let { remaining.put(it) }
        check(prefs(context).edit().putString("items", remaining.toString()).commit())
    }

    @Synchronized
    fun clear(context: Context) { check(prefs(context).edit().clear().commit()) }
}
