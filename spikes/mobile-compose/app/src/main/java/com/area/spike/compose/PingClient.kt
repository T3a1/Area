package com.area.spike.compose

import okhttp3.ResponseBody
import retrofit2.Response
import retrofit2.Retrofit
import retrofit2.http.GET

interface PingApi {
    @GET("ping")
    suspend fun ping(): Response<ResponseBody>
}

sealed interface PingResult {
    data class Ok(val body: String) : PingResult
    data class HttpError(val code: Int) : PingResult
    data class Unreachable(val reason: String) : PingResult
}

object PingClient {
    /** Calls GET {serverUrl}/ping. The base URL comes from the settings screen. */
    suspend fun ping(serverUrl: String): PingResult = try {
        val base = if (serverUrl.endsWith("/")) serverUrl else "$serverUrl/"
        val api = Retrofit.Builder().baseUrl(base).build().create(PingApi::class.java)
        val response = api.ping()
        if (response.isSuccessful) {
            PingResult.Ok(response.body()?.string().orEmpty())
        } else {
            PingResult.HttpError(response.code())
        }
    } catch (e: Exception) {
        // Invalid URL (IllegalArgumentException), DNS failure, connection refused, timeout...
        PingResult.Unreachable(e.message ?: e.javaClass.simpleName)
    }
}
