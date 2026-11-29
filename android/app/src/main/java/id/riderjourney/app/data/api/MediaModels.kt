package id.riderjourney.app.data.api

import kotlinx.serialization.Serializable

@Serializable
data class CreateUploadRequest(
    val purpose: String,
    val contentType: String,
    val sizeBytes: Long,
    val clientMediaId: String,
    val checksumSha256: String,
)

@Serializable
data class UploadIntentResponse(
    val id: String,
    val status: String,
    val uploadUrl: String? = null,
    val method: String? = null,
    val requiredHeaders: Map<String, String>? = null,
    val expiresIn: Int? = null,
    val duplicate: Boolean = false,
    val note: String? = null,
)

@Serializable
data class UploadCompleteResponse(
    val id: String,
    val status: String,
    val purpose: String? = null,
    /** unscanned | clean | quarantined | scan_failed — other users only see clean media. */
    val scanStatus: String? = null,
    val duplicate: Boolean = false,
)

@Serializable
data class DeleteMediaResponse(
    val id: String,
    /** deleting | deleted */
    val status: String,
    val duplicate: Boolean = false,
)

@Serializable
data class MediaErrorBody(
    val code: String? = null,
    val detail: String? = null,
    val references: List<String> = emptyList(),
)

@Serializable
data class SignedUrlResponse(
    val id: String,
    val mimeType: String? = null,
    val sizeBytes: Long? = null,
    val purpose: String? = null,
    /** unscanned | scanning | clean | quarantined | scan_failed */
    val scanStatus: String? = null,
    /** pending_review | approved | rejected | hidden | not_required */
    val moderationStatus: String? = null,
    val pendingReview: Boolean = false,
    val expiresAt: String? = null,
    val expiresIn: Int? = null,
    /** Null while the server withholds the bytes; `blockedReason` says why. */
    val url: String? = null,
    /** MEDIA_NOT_READY while scanning or in review; quarantined/failed arrive as an error. */
    val blockedReason: String? = null,
)

@Serializable
data class MediaAccessResponse(
    val id: String,
    val mimeType: String? = null,
    val sizeBytes: Long? = null,
    val purpose: String? = null,
    val expiresAt: String? = null,
    val downloadUrl: String? = null,
    val downloadExpiresIn: Int? = null,
)

@Serializable
data class StorageQuotaResponse(
    val quotaBytes: Long = 0,
    /** ready + deletion-pending: bytes still stored and still charged. */
    val usedBytes: Long = 0,
    val readyBytes: Long = 0,
    val deletionPendingBytes: Long = 0,
    val reservedBytes: Long = 0,
    val availableBytes: Long = 0,
)
