package com.area.spike.compose

import android.content.Context
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map

private val Context.dataStore by preferencesDataStore(name = "settings")

/** User settings persisted with DataStore. Nothing is hard-coded: every value is user-editable. */
data class Settings(
    val serverUrl: String = "",
    val authEndpoint: String = "",
    val tokenEndpoint: String = "",
    val clientId: String = "",
    val scope: String = "",
)

class SettingsStore(private val context: Context) {
    private object Keys {
        val SERVER_URL = stringPreferencesKey("server_url")
        val AUTH_ENDPOINT = stringPreferencesKey("auth_endpoint")
        val TOKEN_ENDPOINT = stringPreferencesKey("token_endpoint")
        val CLIENT_ID = stringPreferencesKey("client_id")
        val SCOPE = stringPreferencesKey("scope")
    }

    val settings: Flow<Settings> = context.dataStore.data.map { p: Preferences ->
        Settings(
            serverUrl = p[Keys.SERVER_URL] ?: "",
            authEndpoint = p[Keys.AUTH_ENDPOINT] ?: "",
            tokenEndpoint = p[Keys.TOKEN_ENDPOINT] ?: "",
            clientId = p[Keys.CLIENT_ID] ?: "",
            scope = p[Keys.SCOPE] ?: "",
        )
    }

    suspend fun save(s: Settings) {
        context.dataStore.edit { p ->
            p[Keys.SERVER_URL] = s.serverUrl.trim()
            p[Keys.AUTH_ENDPOINT] = s.authEndpoint.trim()
            p[Keys.TOKEN_ENDPOINT] = s.tokenEndpoint.trim()
            p[Keys.CLIENT_ID] = s.clientId.trim()
            p[Keys.SCOPE] = s.scope.trim()
        }
    }
}
