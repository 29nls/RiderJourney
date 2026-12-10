# RiderJourney Android — release keep rules.
# Dependencies (Retrofit, OkHttp, Room, Hilt, WorkManager, MapLibre, LiveKit)
# ship their own consumer rules. Only app-level reflection surfaces live here.

# Retrofit service interfaces: annotation-based, names must survive.
-keepattributes Signature, InnerClasses, EnclosingMethod
-keepattributes RuntimeVisibleAnnotations, RuntimeVisibleParameterAnnotations
-keepclassmembers,allowshrinking,allowobfuscation interface * { @retrofit2.http.* <methods>; }

# kotlinx.serialization: DTOs are constructed reflectively via generated serializers.
# Serialization plugin generates <Dto>$serializer classes; keep them by name.
-keepattributes *Annotation*
-keep class **$serializer { *; }
# Room generated impls are looked up by class name (``<db>_Impl``).
-keep class * extends androidx.room.RoomDatabase { *; }

# WorkManager/Hilt workers are instantiated by name from the manifest/DI graph.
-keep class androidx.work.ListenableWorker { *; }
-keep class * extends androidx.work.ListenableWorker { *; }
