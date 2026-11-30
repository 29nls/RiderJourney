package id.riderjourney.app.data

import android.content.Context
import androidx.core.content.edit
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey
import dagger.hilt.android.qualifiers.ApplicationContext
import javax.inject.Inject
import javax.inject.Singleton

/**
 * The slice of session storage the token authenticator needs, so its refresh
 * policy is testable without an Android Context.
 */
interface TokenSession {
    fun accessToken(): String?
    fun refreshToken(): String?
    fun save(accessToken: String, refreshToken: String)
    fun clear()
}

@Singleton
class TokenStore @Inject constructor(@ApplicationContext context: Context) : TokenSession {
    private val prefs = EncryptedSharedPreferences.create(
        context,
        "riderjourney_secure",
        MasterKey.Builder(context).setKeyScheme(MasterKey.KeyScheme.AES256_GCM).build(),
        EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
        EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM,
    )

    @Synchronized
    override fun accessToken(): String? = prefs.getString("access_token", null)

    @Synchronized
    override fun refreshToken(): String? = prefs.getString("refresh_token", null)

    @Synchronized
    override fun save(accessToken: String, refreshToken: String) {
        prefs.edit {
            putString("access_token", accessToken)
            putString("refresh_token", refreshToken)
        }
    }

    @Synchronized
    override fun clear() {
        prefs.edit {
            remove("access_token")
            remove("refresh_token")
        }
    }
}
