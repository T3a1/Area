package com.area.spike.compose

import android.net.Uri
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch
import net.openid.appauth.AuthorizationException
import net.openid.appauth.AuthorizationRequest
import net.openid.appauth.AuthorizationResponse
import net.openid.appauth.AuthorizationService
import net.openid.appauth.AuthorizationServiceConfiguration
import net.openid.appauth.ResponseTypeValues

/** Must match the manifest placeholder appAuthRedirectScheme in app/build.gradle.kts. */
private const val REDIRECT_URI = "area-spike://oauth/callback"

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val store = SettingsStore(applicationContext)
        setContent {
            MaterialTheme {
                Scaffold { padding -> SpikeScreen(store, Modifier.padding(padding)) }
            }
        }
    }
}

private sealed interface PingUi {
    data object Idle : PingUi
    data object Loading : PingUi
    data object NoUrl : PingUi
    data class Done(val result: PingResult) : PingUi
}

private sealed interface OAuthUi {
    data object Idle : OAuthUi
    data object MissingFields : OAuthUi
    data object Cancelled : OAuthUi
    data class Success(val codePrefix: String) : OAuthUi
    data class Error(val message: String) : OAuthUi
}

@Composable
private fun SpikeScreen(store: SettingsStore, modifier: Modifier = Modifier) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()

    var draft by remember { mutableStateOf(Settings()) }
    var savedFlag by remember { mutableStateOf(false) }
    var pingUi by remember { mutableStateOf<PingUi>(PingUi.Idle) }
    var oauthUi by remember { mutableStateOf<OAuthUi>(OAuthUi.Idle) }

    LaunchedEffect(Unit) { draft = store.settings.first() }

    val authService = remember { AuthorizationService(context) }
    DisposableEffect(Unit) { onDispose { authService.dispose() } }

    val authLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        val data = result.data
        val response = data?.let { AuthorizationResponse.fromIntent(it) }
        val error = data?.let { AuthorizationException.fromIntent(it) }
        oauthUi = when {
            response != null -> OAuthUi.Success(response.authorizationCode.orEmpty().take(6))
            error != null -> OAuthUi.Error(error.errorDescription ?: error.error ?: error.code.toString())
            else -> OAuthUi.Cancelled
        }
    }

    Column(
        modifier = modifier
            .fillMaxSize()
            .verticalScroll(rememberScrollState())
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        // Step 1: server address, persisted.
        SectionTitle(stringResource(R.string.section_server))
        Field(R.string.server_url_label, draft.serverUrl) { draft = draft.copy(serverUrl = it); savedFlag = false }

        // Step 4 inputs: OAuth provider, user-configurable.
        SectionTitle(stringResource(R.string.section_oauth))
        Field(R.string.oauth_endpoint_label, draft.authEndpoint) { draft = draft.copy(authEndpoint = it); savedFlag = false }
        Field(R.string.oauth_token_endpoint_label, draft.tokenEndpoint) { draft = draft.copy(tokenEndpoint = it); savedFlag = false }
        Field(R.string.oauth_client_id_label, draft.clientId) { draft = draft.copy(clientId = it); savedFlag = false }
        Field(R.string.oauth_scope_label, draft.scope) { draft = draft.copy(scope = it); savedFlag = false }

        Button(onClick = { scope.launch { store.save(draft); savedFlag = true } }) {
            Text(stringResource(R.string.save))
        }
        if (savedFlag)
            Text(stringResource(R.string.saved))

        HorizontalDivider()

        // Step 2: GET /ping.
        SectionTitle(stringResource(R.string.section_ping))
        Button(onClick = {
            val url = draft.serverUrl.trim()
            if (url.isEmpty()) {
                pingUi = PingUi.NoUrl
            } else {
                pingUi = PingUi.Loading
                scope.launch { pingUi = PingUi.Done(PingClient.ping(url)) }
            }
        }) { Text(stringResource(R.string.ping_button)) }
        Text(
            when (val p = pingUi) {
                PingUi.Idle -> stringResource(R.string.ping_idle)
                PingUi.Loading -> stringResource(R.string.ping_loading)
                PingUi.NoUrl -> stringResource(R.string.ping_no_url)
                is PingUi.Done -> when (val r = p.result) {
                    is PingResult.Ok -> stringResource(R.string.ping_ok, r.body)
                    is PingResult.HttpError -> stringResource(R.string.ping_http_error, r.code)
                    is PingResult.Unreachable -> stringResource(R.string.ping_unreachable, r.reason)
                }
            }
        )

        HorizontalDivider()

        // Step 4: open the authorization URL in a Custom Tab, receive the deep-link redirect.
        Button(onClick = {
            val s = draft
            if (s.authEndpoint.isBlank() || s.tokenEndpoint.isBlank() || s.clientId.isBlank()) {
                oauthUi = OAuthUi.MissingFields
                return@Button
            }
            try {
                val config = AuthorizationServiceConfiguration(
                    Uri.parse(s.authEndpoint.trim()),
                    Uri.parse(s.tokenEndpoint.trim()),
                )
                val builder = AuthorizationRequest.Builder(
                    config,
                    s.clientId.trim(),
                    ResponseTypeValues.CODE,
                    Uri.parse(REDIRECT_URI),
                )
                if (s.scope.isNotBlank()) builder.setScope(s.scope.trim())
                // AppAuth adds PKCE (S256) and state by default.
                authLauncher.launch(authService.getAuthorizationRequestIntent(builder.build()))
            } catch (e: Exception) {
                oauthUi = OAuthUi.Error(e.message ?: e.javaClass.simpleName)
            }
        }) { Text(stringResource(R.string.oauth_button)) }
        Text(
            when (val o = oauthUi) {
                OAuthUi.Idle -> stringResource(R.string.oauth_idle)
                OAuthUi.MissingFields -> stringResource(R.string.oauth_missing_fields)
                OAuthUi.Cancelled -> stringResource(R.string.oauth_cancelled)
                is OAuthUi.Success -> stringResource(R.string.oauth_success, o.codePrefix)
                is OAuthUi.Error -> stringResource(R.string.oauth_error, o.message)
            }
        )
    }
}

@Composable
private fun SectionTitle(text: String) {
    Text(text, style = MaterialTheme.typography.titleMedium, modifier = Modifier.semantics { heading() })
}

@Composable
private fun Field(labelRes: Int, value: String, onChange: (String) -> Unit) {
    OutlinedTextField(
        value = value,
        onValueChange = onChange,
        label = { Text(stringResource(labelRes)) },
        singleLine = true,
        modifier = Modifier.fillMaxWidth(),
    )
}
