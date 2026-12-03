package dev.feeddo.reactnative;

import android.app.Activity;
import android.app.Dialog;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import android.media.MediaPlayer;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.OpenableColumns;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.MimeTypeMap;
import android.widget.FrameLayout;
import android.widget.MediaController;
import android.widget.ProgressBar;
import android.widget.TextView;
import android.widget.VideoView;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;

import com.facebook.react.bridge.ActivityEventListener;
import com.facebook.react.bridge.Arguments;
import com.facebook.react.bridge.BaseActivityEventListener;
import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;
import com.facebook.react.bridge.ReadableMap;
import com.facebook.react.bridge.ReadableMapKeySetIterator;
import com.facebook.react.bridge.WritableMap;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

public class FeeddoReactNativeModule extends ReactContextBaseJavaModule {
  private static final int REQUEST_PICK_IMAGE = 41721;
  private static final String EXTRA_HANDLED = "dev.feeddo.reactnative.EXTRA_NOTIFICATION_HANDLED";

  private final ReactApplicationContext reactContext;
  @Nullable
  private Promise pendingPickPromise;

  private final ActivityEventListener activityEventListener = new BaseActivityEventListener() {
    @Override
    public void onActivityResult(Activity activity, int requestCode, int resultCode, Intent data) {
      if (requestCode != REQUEST_PICK_IMAGE) {
        return;
      }
      Promise promise = pendingPickPromise;
      pendingPickPromise = null;
      if (promise == null) {
        return;
      }

      if (resultCode != Activity.RESULT_OK || data == null || data.getData() == null) {
        promise.resolve(null);
        return;
      }

      final Uri selectedUri = data.getData();
      new Thread(() -> {
        try {
          WritableMap fileResult = copyUriToCache(selectedUri);
          promise.resolve(fileResult);
        } catch (Exception e) {
          promise.reject("pick_error", e.getMessage(), e);
        }
      }).start();
    }
  };

  public FeeddoReactNativeModule(ReactApplicationContext reactContext) {
    super(reactContext);
    this.reactContext = reactContext;
    reactContext.addActivityEventListener(activityEventListener);
  }

  @NonNull
  @Override
  public String getName() {
    return "FeeddoReactNative";
  }

  @ReactMethod
  public void getDeviceInfo(Promise promise) {
    try {
      WritableMap map = Arguments.createMap();
      map.putString("platform", "android");
      map.putString("deviceModel", Build.MANUFACTURER + " " + Build.MODEL);
      map.putString("osVersion", "Android " + Build.VERSION.RELEASE + " (SDK " + Build.VERSION.SDK_INT + ")");
      map.putString("packageName", reactContext.getPackageName());

      Locale locale = Locale.getDefault();
      map.putString("locale", locale.toString());
      String country = locale.getCountry();
      if (country != null && !country.isEmpty()) {
        map.putString("countryCode", country);
      }

      try {
        PackageManager pm = reactContext.getPackageManager();
        PackageInfo pkgInfo;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
          pkgInfo = pm.getPackageInfo(reactContext.getPackageName(), PackageManager.PackageInfoFlags.of(0));
        } else {
          pkgInfo = pm.getPackageInfo(reactContext.getPackageName(), 0);
        }
        if (pkgInfo.versionName != null) {
          map.putString("appVersion", pkgInfo.versionName);
        }
        long versionCode = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
            ? pkgInfo.getLongVersionCode()
            : pkgInfo.versionCode;
        map.putString("appBuildNumber", String.valueOf(versionCode));
      } catch (Exception ignored) {
      }

      promise.resolve(map);
    } catch (Exception e) {
      promise.reject("device_info_error", e.getMessage(), e);
    }
  }

  @ReactMethod
  public void pickImage(Promise promise) {
    Activity activity = getCurrentActivity();
    if (activity == null) {
      promise.reject("no_activity", "Current activity is null");
      return;
    }

    if (pendingPickPromise != null) {
      pendingPickPromise.resolve(null);
      pendingPickPromise = null;
    }
    pendingPickPromise = promise;

    try {
      Intent intent = new Intent(Intent.ACTION_GET_CONTENT);
      intent.setType("image/*");
      intent.addCategory(Intent.CATEGORY_OPENABLE);
      Intent chooser = Intent.createChooser(intent, "Select Image");
      activity.startActivityForResult(chooser, REQUEST_PICK_IMAGE);
    } catch (Exception e) {
      pendingPickPromise = null;
      promise.reject("pick_error", e.getMessage(), e);
    }
  }

  @ReactMethod
  public void openVideoPlayer(String url, @Nullable ReadableMap headers, Promise promise) {
    final Activity activity = getCurrentActivity();
    if (activity == null) {
      promise.reject("no_activity", "Current activity is null");
      return;
    }

    final Map<String, String> headerMap = new HashMap<>();
    if (headers != null) {
      ReadableMapKeySetIterator it = headers.keySetIterator();
      while (it.hasNextKey()) {
        String key = it.nextKey();
        String val = headers.getString(key);
        if (val != null) {
          headerMap.put(key, val);
        }
      }
    }

    activity.runOnUiThread(() -> {
      try {
        final Dialog dialog = new Dialog(activity, android.R.style.Theme_Black_NoTitleBar_Fullscreen);
        FrameLayout root = new FrameLayout(activity);
        root.setBackgroundColor(Color.BLACK);

        final VideoView videoView = new VideoView(activity);
        FrameLayout.LayoutParams videoParams = new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.MATCH_PARENT,
            Gravity.CENTER
        );
        videoView.setLayoutParams(videoParams);

        final ProgressBar spinner = new ProgressBar(activity);
        FrameLayout.LayoutParams spinnerParams = new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT,
            ViewGroup.LayoutParams.WRAP_CONTENT,
            Gravity.CENTER
        );
        spinner.setLayoutParams(spinnerParams);

        MediaController controller = new MediaController(activity);
        controller.setAnchorView(videoView);
        videoView.setMediaController(controller);

        videoView.setOnPreparedListener((MediaPlayer mp) -> {
          spinner.setVisibility(View.GONE);
          videoView.start();
        });
        videoView.setOnErrorListener((mp, what, extra) -> {
          spinner.setVisibility(View.GONE);
          return false;
        });

        TextView closeBtn = new TextView(activity);
        closeBtn.setText("✕");
        closeBtn.setTextColor(Color.WHITE);
        closeBtn.setTextSize(18f);
        closeBtn.setGravity(Gravity.CENTER);
        GradientDrawable bg = new GradientDrawable();
        bg.setColor(0x99000000);
        bg.setShape(GradientDrawable.OVAL);
        closeBtn.setBackground(bg);

        float density = activity.getResources().getDisplayMetrics().density;
        int btnSize = (int) (40 * density);
        int margin = (int) (16 * density);
        FrameLayout.LayoutParams closeParams = new FrameLayout.LayoutParams(btnSize, btnSize, Gravity.TOP | Gravity.END);
        closeParams.setMargins(margin, margin * 2, margin, margin);
        closeBtn.setLayoutParams(closeParams);
        closeBtn.setOnClickListener(v -> dialog.dismiss());

        root.addView(videoView);
        root.addView(spinner);
        root.addView(closeBtn);

        dialog.setContentView(root);
        dialog.setOnDismissListener(d -> {
          try {
            videoView.stopPlayback();
          } catch (Exception ignored) {
          }
        });

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP && !headerMap.isEmpty()) {
          videoView.setVideoURI(Uri.parse(url), headerMap);
        } else {
          videoView.setVideoURI(Uri.parse(url));
        }

        dialog.show();
        promise.resolve(true);
      } catch (Exception e) {
        promise.reject("video_error", e.getMessage(), e);
      }
    });
  }

  @ReactMethod
  public void createNotificationChannel(String channelId, String channelName, String description, Promise promise) {
    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        NotificationManager nm = (NotificationManager) reactContext.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) {
          NotificationChannel channel = new NotificationChannel(
              channelId,
              channelName,
              NotificationManager.IMPORTANCE_HIGH
          );
          channel.setDescription(description);
          channel.enableLights(true);
          channel.enableVibration(true);
          nm.createNotificationChannel(channel);
        }
      }
      promise.resolve(true);
    } catch (Exception e) {
      promise.reject("channel_error", e.getMessage(), e);
    }
  }

  @ReactMethod
  public void getInitialNotification(Promise promise) {
    Activity activity = getCurrentActivity();
    if (activity == null) {
      promise.resolve(null);
      return;
    }
    Intent intent = activity.getIntent();
    if (intent == null || intent.getBooleanExtra(EXTRA_HANDLED, false)) {
      promise.resolve(null);
      return;
    }
    Bundle extras = intent.getExtras();
    if (extras == null) {
      promise.resolve(null);
      return;
    }
    boolean isFeeddo = extras.containsKey("conversationId")
        || extras.containsKey("taskId")
        || "feeddo".equals(extras.getString("source"));
    if (!isFeeddo) {
      promise.resolve(null);
      return;
    }
    WritableMap result = Arguments.createMap();
    for (String key : extras.keySet()) {
      Object val = extras.get(key);
      if (val instanceof String) {
        result.putString(key, (String) val);
      }
    }
    intent.putExtra(EXTRA_HANDLED, true);
    promise.resolve(result);
  }

  private WritableMap copyUriToCache(Uri uri) throws Exception {
    ContentResolver resolver = reactContext.getContentResolver();
    String mimeType = resolver.getType(uri);
    String fileName = queryFileName(resolver, uri);

    String ext = null;
    if (mimeType != null) {
      ext = MimeTypeMap.getSingleton().getExtensionFromMimeType(mimeType);
    }
    if ((ext == null || ext.isEmpty()) && fileName != null && fileName.contains(".")) {
      ext = fileName.substring(fileName.lastIndexOf('.') + 1);
    }
    if (ext == null || ext.isEmpty()) {
      ext = "jpg";
    }
    if (mimeType == null || mimeType.isEmpty()) {
      mimeType = "image/" + (ext.equals("jpg") ? "jpeg" : ext);
    }
    if (fileName == null || fileName.isEmpty()) {
      fileName = "image_" + System.currentTimeMillis() + "." + ext;
    }

    File outFile = new File(reactContext.getCacheDir(), "feeddo_" + UUID.randomUUID().toString() + "_" + fileName);
    try (InputStream in = resolver.openInputStream(uri);
         FileOutputStream out = new FileOutputStream(outFile)) {
      if (in == null) {
        throw new Exception("Unable to open image stream");
      }
      byte[] buffer = new byte[8192];
      int len;
      while ((len = in.read(buffer)) != -1) {
        out.write(buffer, 0, len);
      }
      out.flush();
    }

    WritableMap map = Arguments.createMap();
    map.putString("uri", Uri.fromFile(outFile).toString());
    map.putString("name", fileName);
    map.putString("type", mimeType);
    return map;
  }

  @Nullable
  private String queryFileName(ContentResolver resolver, Uri uri) {
    try (Cursor cursor = resolver.query(uri, null, null, null, null)) {
      if (cursor != null && cursor.moveToFirst()) {
        int idx = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME);
        if (idx >= 0) {
          return cursor.getString(idx);
        }
      }
    } catch (Exception ignored) {
    }
    return null;
  }
}
