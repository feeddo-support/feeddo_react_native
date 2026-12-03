#import "FeeddoReactNativeModule.h"

#import <UIKit/UIKit.h>
#import <AVKit/AVKit.h>
#import <AVFoundation/AVFoundation.h>
#import <UserNotifications/UserNotifications.h>
#import <objc/runtime.h>

#if __has_include(<PhotosUI/PhotosUI.h>)
#import <PhotosUI/PhotosUI.h>
#endif

#if __has_include(<UniformTypeIdentifiers/UniformTypeIdentifiers.h>)
#import <UniformTypeIdentifiers/UniformTypeIdentifiers.h>
#endif

#import <MobileCoreServices/MobileCoreServices.h>

// ============================================================================
// Helper: Find top-most UIViewController (works over RN Modals)
// ============================================================================
static UIViewController *FeeddoTopViewController(void) {
  UIWindow *keyWindow = nil;
  if (@available(iOS 13.0, *)) {
    for (UIScene *scene in UIApplication.sharedApplication.connectedScenes) {
      if (scene.activationState == UISceneActivationStateForegroundActive &&
          [scene isKindOfClass:[UIWindowScene class]]) {
        UIWindowScene *windowScene = (UIWindowScene *)scene;
        for (UIWindow *win in windowScene.windows) {
          if (win.isKeyWindow) {
            keyWindow = win;
            break;
          }
        }
        if (!keyWindow && windowScene.windows.count > 0) {
          keyWindow = windowScene.windows.firstObject;
        }
        if (keyWindow) break;
      }
    }
  }
  if (!keyWindow) {
#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wdeprecated-declarations"
    keyWindow = UIApplication.sharedApplication.keyWindow;
#pragma clang diagnostic pop
  }
  UIViewController *top = keyWindow.rootViewController;
  while (top.presentedViewController && !top.presentedViewController.isBeingDismissed) {
    top = top.presentedViewController;
  }
  return top;
}

// ============================================================================
// Helper: APNs Payload Normalization (matches Flutter & iOS SDKs)
// ============================================================================
static id FeeddoSanitizeJsonValue(id value) {
  if (!value || [value isKindOfClass:[NSNull class]]) {
    return nil;
  }
  if ([value isKindOfClass:[NSString class]] ||
      [value isKindOfClass:[NSNumber class]]) {
    return value;
  }
  if ([value isKindOfClass:[NSArray class]]) {
    NSMutableArray *arr = [NSMutableArray array];
    for (id item in (NSArray *)value) {
      id sanitized = FeeddoSanitizeJsonValue(item);
      if (sanitized) [arr addObject:sanitized];
    }
    return arr;
  }
  if ([value isKindOfClass:[NSDictionary class]]) {
    NSMutableDictionary *dict = [NSMutableDictionary dictionary];
    [(NSDictionary *)value enumerateKeysAndObjectsUsingBlock:^(id key, id obj, BOOL *stop) {
      if ([key isKindOfClass:[NSString class]]) {
        id sanitized = FeeddoSanitizeJsonValue(obj);
        if (sanitized) dict[key] = sanitized;
      }
    }];
    return dict;
  }
  return [value description];
}

static NSDictionary *FeeddoNormalizeNotificationPayload(NSDictionary *userInfo) {
  NSMutableDictionary *normalized = [NSMutableDictionary dictionary];
  if (!userInfo) return normalized;

  // 1. Nested data (dictionary or JSON string)
  id rawData = userInfo[@"data"];
  if ([rawData isKindOfClass:[NSDictionary class]]) {
    [(NSDictionary *)rawData enumerateKeysAndObjectsUsingBlock:^(id key, id obj, BOOL *stop) {
      if ([key isKindOfClass:[NSString class]]) {
        id sanitized = FeeddoSanitizeJsonValue(obj);
        if (sanitized) normalized[key] = sanitized;
      }
    }];
  } else if ([rawData isKindOfClass:[NSString class]]) {
    NSData *jsonData = [(NSString *)rawData dataUsingEncoding:NSUTF8StringEncoding];
    if (jsonData) {
      id parsed = [NSJSONSerialization JSONObjectWithData:jsonData options:0 error:nil];
      if ([parsed isKindOfClass:[NSDictionary class]]) {
        [(NSDictionary *)parsed enumerateKeysAndObjectsUsingBlock:^(id key, id obj, BOOL *stop) {
          if ([key isKindOfClass:[NSString class]]) {
            id sanitized = FeeddoSanitizeJsonValue(obj);
            if (sanitized) normalized[key] = sanitized;
          }
        }];
      }
    }
  }

  // 2. Top-level keys excluding aps and data
  [userInfo enumerateKeysAndObjectsUsingBlock:^(id key, id obj, BOOL *stop) {
    if (![key isKindOfClass:[NSString class]]) return;
    NSString *keyStr = (NSString *)key;
    if ([keyStr isEqualToString:@"aps"] || [keyStr isEqualToString:@"data"]) return;
    if (!normalized[keyStr]) {
      id sanitized = FeeddoSanitizeJsonValue(obj);
      if (sanitized) normalized[keyStr] = sanitized;
    }
  }];

  // 3. Extract title, body, and badge from aps
  NSDictionary *aps = [userInfo[@"aps"] isKindOfClass:[NSDictionary class]] ? userInfo[@"aps"] : nil;
  if (aps) {
    id alert = aps[@"alert"];
    if ([alert isKindOfClass:[NSDictionary class]]) {
      NSString *title = alert[@"title"];
      if ([title isKindOfClass:[NSString class]] && title.length > 0 && !normalized[@"title"]) {
        normalized[@"title"] = title;
      }
      NSString *body = alert[@"body"];
      if ([body isKindOfClass:[NSString class]] && body.length > 0 && !normalized[@"body"]) {
        normalized[@"body"] = body;
      }
    } else if ([alert isKindOfClass:[NSString class]] && ((NSString *)alert).length > 0 && !normalized[@"body"]) {
      normalized[@"body"] = alert;
    }

    id badge = aps[@"badge"];
    if (badge && ![badge isKindOfClass:[NSNull class]] && !normalized[@"badge"]) {
      id sanitized = FeeddoSanitizeJsonValue(badge);
      if (sanitized) normalized[@"badge"] = sanitized;
    }
  }

  return normalized;
}

// ============================================================================
// FeeddoReactNativeModule: DeviceInfo + Image Picker + Video Player
// ============================================================================
@interface FeeddoReactNativeModule () <
  UIImagePickerControllerDelegate,
  UINavigationControllerDelegate,
  UIAdaptivePresentationControllerDelegate
#if __has_include(<PhotosUI/PhotosUI.h>)
  , PHPickerViewControllerDelegate
#endif
>
@property (nonatomic, copy, nullable) RCTPromiseResolveBlock pendingPickResolve;
@property (nonatomic, copy, nullable) RCTPromiseRejectBlock pendingPickReject;
@end

@implementation FeeddoReactNativeModule

RCT_EXPORT_MODULE(FeeddoReactNative);

+ (BOOL)requiresMainQueueSetup {
  return NO;
}

RCT_EXPORT_METHOD(getDeviceInfo:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject) {
  dispatch_async(dispatch_get_main_queue(), ^{
    UIDevice *device = [UIDevice currentDevice];
    NSDictionary *infoDict = [[NSBundle mainBundle] infoDictionary];
    NSString *appVersion = infoDict[@"CFBundleShortVersionString"];
    NSString *appBuild = infoDict[@"CFBundleVersion"];
    NSString *bundleId = [[NSBundle mainBundle] bundleIdentifier];
    NSLocale *locale = [NSLocale currentLocale];
    NSString *localeId = [locale localeIdentifier];
    NSString *countryCode = [locale objectForKey:NSLocaleCountryCode];

    NSMutableDictionary *result = [NSMutableDictionary dictionary];
    result[@"platform"] = @"ios";
    result[@"deviceModel"] = device.model ?: @"iOS";
    result[@"osVersion"] = [NSString stringWithFormat:@"%@ %@", device.systemName ?: @"iOS", device.systemVersion ?: @""];
    if (appVersion) result[@"appVersion"] = appVersion;
    if (appBuild) result[@"appBuildNumber"] = appBuild;
    if (bundleId) result[@"packageName"] = bundleId;
    if (localeId) result[@"locale"] = localeId;
    if (countryCode) result[@"countryCode"] = countryCode;

    resolve(result);
  });
}

RCT_EXPORT_METHOD(pickImage:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject) {
  dispatch_async(dispatch_get_main_queue(), ^{
    if (self.pendingPickResolve) {
      self.pendingPickResolve([NSNull null]);
      self.pendingPickResolve = nil;
      self.pendingPickReject = nil;
    }

    UIViewController *topVC = FeeddoTopViewController();
    if (!topVC) {
      reject(@"no_view_controller", @"Unable to find active view controller", nil);
      return;
    }

    self.pendingPickResolve = resolve;
    self.pendingPickReject = reject;

    if (@available(iOS 14.0, *)) {
      PHPickerConfiguration *config = [[PHPickerConfiguration alloc] init];
      config.selectionLimit = 1;
      config.filter = [PHPickerFilter imagesFilter];

      PHPickerViewController *picker = [[PHPickerViewController alloc] initWithConfiguration:config];
      picker.delegate = self;
      picker.presentationController.delegate = self;
      [topVC presentViewController:picker animated:YES completion:nil];
      return;
    }

    UIImagePickerController *imagePicker = [[UIImagePickerController alloc] init];
    imagePicker.sourceType = UIImagePickerControllerSourceTypePhotoLibrary;
#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wdeprecated-declarations"
    imagePicker.mediaTypes = @[(NSString *)kUTTypeImage];
#pragma clang diagnostic pop
    imagePicker.delegate = self;
    imagePicker.presentationController.delegate = self;
    [topVC presentViewController:imagePicker animated:YES completion:nil];
  });
}

RCT_EXPORT_METHOD(openVideoPlayer:(NSString *)urlString
                  headers:(NSDictionary *)headers
                  resolver:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject) {
  dispatch_async(dispatch_get_main_queue(), ^{
    NSURL *url = [NSURL URLWithString:urlString];
    if (!url) {
      reject(@"invalid_url", @"Invalid video URL", nil);
      return;
    }

    UIViewController *topVC = FeeddoTopViewController();
    if (!topVC) {
      reject(@"no_view_controller", @"Unable to find active view controller", nil);
      return;
    }

    NSDictionary *options = headers && headers.count > 0
      ? @{ @"AVURLAssetHTTPHeaderFieldsKey": headers }
      : nil;
    AVURLAsset *asset = [AVURLAsset URLAssetWithURL:url options:options];
    AVPlayerItem *item = [AVPlayerItem playerItemWithAsset:asset];
    AVPlayer *player = [AVPlayer playerWithPlayerItem:item];

    AVPlayerViewController *playerVC = [[AVPlayerViewController alloc] init];
    playerVC.player = player;
    [topVC presentViewController:playerVC animated:YES completion:^{
      [player play];
      resolve(@(YES));
    }];
  });
}

RCT_EXPORT_METHOD(createNotificationChannel:(NSString *)channelId
                  channelName:(NSString *)channelName
                  description:(NSString *)description
                  resolver:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject) {
  // No-op on iOS (Android notification channels only)
  resolve(@(YES));
}

- (void)finishPickWithResult:(nullable id)result error:(nullable NSError *)error {
  dispatch_async(dispatch_get_main_queue(), ^{
    RCTPromiseResolveBlock resolve = self.pendingPickResolve;
    RCTPromiseRejectBlock reject = self.pendingPickReject;
    self.pendingPickResolve = nil;
    self.pendingPickReject = nil;

    if (error && reject) {
      reject(@"pick_error", error.localizedDescription, error);
    } else if (resolve) {
      resolve(result ?: [NSNull null]);
    }
  });
}

- (nullable NSDictionary *)saveImageToTempFile:(UIImage *)image preferredName:(nullable NSString *)preferredName {
  if (!image) return nil;
  NSData *data = UIImageJPEGRepresentation(image, 0.9);
  NSString *ext = @"jpg";
  NSString *mime = @"image/jpeg";
  if (!data) {
    data = UIImagePNGRepresentation(image);
    ext = @"png";
    mime = @"image/png";
  }
  if (!data) return nil;

  NSString *fileName = preferredName.length > 0
    ? [NSString stringWithFormat:@"%@.%@", [preferredName stringByDeletingPathExtension], ext]
    : [NSString stringWithFormat:@"feeddo_%@.%@", [[NSUUID UUID] UUIDString], ext];
  NSString *path = [NSTemporaryDirectory() stringByAppendingPathComponent:
                    [NSString stringWithFormat:@"%@_%@", [[NSUUID UUID] UUIDString], fileName]];
  if (![data writeToFile:path atomically:YES]) {
    return nil;
  }
  NSURL *fileURL = [NSURL fileURLWithPath:path];
  return @{
    @"uri": fileURL.absoluteString,
    @"name": fileName,
    @"type": mime
  };
}

- (void)presentationControllerDidDismiss:(UIPresentationController *)presentationController {
  [self finishPickWithResult:nil error:nil];
}

#if __has_include(<PhotosUI/PhotosUI.h>)
- (void)picker:(PHPickerViewController *)picker didFinishPicking:(NSArray<PHPickerResult *> *)results API_AVAILABLE(ios(14)) {
  [picker dismissViewControllerAnimated:YES completion:nil];

  if (results.count == 0) {
    [self finishPickWithResult:nil error:nil];
    return;
  }

  PHPickerResult *first = results.firstObject;
  NSItemProvider *provider = first.itemProvider;

  if (@available(iOS 14.0, *)) {
    if ([provider hasItemConformingToTypeIdentifier:UTTypeImage.identifier]) {
      NSString *suggested = provider.suggestedName;
      [provider loadFileRepresentationForTypeIdentifier:UTTypeImage.identifier completionHandler:^(NSURL * _Nullable url, NSError * _Nullable error) {
        if (url) {
          NSString *ext = url.pathExtension.lowercaseString;
          if (ext.length == 0) ext = @"jpg";
          NSString *mime = @"image/jpeg";
          if ([ext isEqualToString:@"png"]) mime = @"image/png";
          else if ([ext isEqualToString:@"gif"]) mime = @"image/gif";
          else if ([ext isEqualToString:@"webp"]) mime = @"image/webp";
          else if ([ext isEqualToString:@"heic"] || [ext isEqualToString:@"heif"]) {
            // Convert HEIC to JPEG for broad server/preview compatibility
            NSData *rawData = [NSData dataWithContentsOfURL:url];
            UIImage *img = rawData ? [UIImage imageWithData:rawData] : nil;
            NSDictionary *converted = [self saveImageToTempFile:img preferredName:suggested];
            if (converted) {
              [self finishPickWithResult:converted error:nil];
              return;
            }
          }

          NSString *fileName = suggested.length > 0
            ? [NSString stringWithFormat:@"%@.%@", [suggested stringByDeletingPathExtension], ext]
            : (url.lastPathComponent ?: [NSString stringWithFormat:@"image.%@", ext]);
          NSString *destPath = [NSTemporaryDirectory() stringByAppendingPathComponent:
                                [NSString stringWithFormat:@"%@_%@", [[NSUUID UUID] UUIDString], fileName]];
          NSURL *destURL = [NSURL fileURLWithPath:destPath];
          NSError *copyErr = nil;
          if ([[NSFileManager defaultManager] copyItemAtURL:url toURL:destURL error:&copyErr]) {
            [self finishPickWithResult:@{
              @"uri": destURL.absoluteString,
              @"name": fileName,
              @"type": mime
            } error:nil];
            return;
          }
        }

        if ([provider canLoadObjectOfClass:[UIImage class]]) {
          [provider loadObjectOfClass:[UIImage class] completionHandler:^(id<NSItemProviderReading> _Nullable object, NSError * _Nullable loadErr) {
            UIImage *img = [object isKindOfClass:[UIImage class]] ? (UIImage *)object : nil;
            NSDictionary *res = [self saveImageToTempFile:img preferredName:suggested];
            [self finishPickWithResult:res error:res ? nil : loadErr];
          }];
        } else {
          [self finishPickWithResult:nil error:error];
        }
      }];
      return;
    }
  }

  [self finishPickWithResult:nil error:nil];
}
#endif

- (void)imagePickerControllerDidCancel:(UIImagePickerController *)picker {
  [picker dismissViewControllerAnimated:YES completion:nil];
  [self finishPickWithResult:nil error:nil];
}

- (void)imagePickerController:(UIImagePickerController *)picker didFinishPickingMediaWithInfo:(NSDictionary<UIImagePickerControllerInfoKey,id> *)info {
  [picker dismissViewControllerAnimated:YES completion:nil];
  NSURL *imageURL = info[UIImagePickerControllerImageURL];
  if (imageURL) {
    NSString *ext = imageURL.pathExtension.lowercaseString ?: @"jpg";
    NSString *mime = [ext isEqualToString:@"png"] ? @"image/png" : @"image/jpeg";
    NSString *fileName = imageURL.lastPathComponent ?: [NSString stringWithFormat:@"image.%@", ext];
    NSString *destPath = [NSTemporaryDirectory() stringByAppendingPathComponent:
                          [NSString stringWithFormat:@"%@_%@", [[NSUUID UUID] UUIDString], fileName]];
    NSURL *destURL = [NSURL fileURLWithPath:destPath];
    if ([[NSFileManager defaultManager] copyItemAtURL:imageURL toURL:destURL error:nil]) {
      [self finishPickWithResult:@{
        @"uri": destURL.absoluteString,
        @"name": fileName,
        @"type": mime
      } error:nil];
      return;
    }
  }
  UIImage *img = info[UIImagePickerControllerOriginalImage];
  NSDictionary *res = [self saveImageToTempFile:img preferredName:nil];
  [self finishPickWithResult:res error:nil];
}

@end

// ============================================================================
// FeeddoReactNativeApnsModule: Direct APNs Bridge (opt-in, zero AppDelegate code)
// ============================================================================
static NSString *sCachedApnsToken = nil;
static NSDictionary *sPendingInitialNotification = nil;
static __weak FeeddoReactNativeApnsModule *sActiveApnsModule = nil;
static BOOL sApnsInitialized = NO;
static BOOL sApnsHooksInstalled = NO;

@interface FeeddoReactNativeApnsModule () <UNUserNotificationCenterDelegate>
@property (nonatomic, weak, nullable) id<UNUserNotificationCenterDelegate> previousCenterDelegate;
@property (nonatomic, assign) BOOL hasListeners;
@property (nonatomic, assign) BOOL foregroundAlert;
@property (nonatomic, assign) BOOL foregroundBadge;
@property (nonatomic, assign) BOOL foregroundSound;
- (void)emitTokenEvent:(NSString *)token;
- (void)emitErrorEvent:(NSString *)message;
@end

static void (*sOrigDidRegisterIMP)(id, SEL, UIApplication *, NSData *) = NULL;
static void (*sOrigDidFailIMP)(id, SEL, UIApplication *, NSError *) = NULL;

__attribute__((constructor))
static void FeeddoRegisterRemoteLaunchObserver(void) {
  @autoreleasepool {
    [[NSNotificationCenter defaultCenter] addObserverForName:UIApplicationDidFinishLaunchingNotification
                                                      object:nil
                                                       queue:nil
                                                  usingBlock:^(NSNotification *note) {
      NSDictionary *remoteNotif = note.userInfo[UIApplicationLaunchOptionsRemoteNotificationKey];
      if ([remoteNotif isKindOfClass:[NSDictionary class]]) {
        sPendingInitialNotification = FeeddoNormalizeNotificationPayload(remoteNotif);
      }
    }];
  }
}

static void FeeddoSwizzledDidRegister(id self, SEL _cmd, UIApplication *application, NSData *deviceToken) {
  const unsigned char *bytes = (const unsigned char *)deviceToken.bytes;
  NSMutableString *hexToken = [NSMutableString stringWithCapacity:deviceToken.length * 2];
  for (NSUInteger i = 0; i < deviceToken.length; i++) {
    [hexToken appendFormat:@"%02.2hhx", bytes[i]];
  }
  NSString *tokenCopy = [hexToken copy];
  sCachedApnsToken = tokenCopy;

  dispatch_async(dispatch_get_main_queue(), ^{
    FeeddoReactNativeApnsModule *module = sActiveApnsModule;
    if (module) {
      [module emitTokenEvent:tokenCopy];
    }
  });

  if (sOrigDidRegisterIMP) {
    sOrigDidRegisterIMP(self, _cmd, application, deviceToken);
  }
}

static void FeeddoSwizzledDidFail(id self, SEL _cmd, UIApplication *application, NSError *error) {
  NSString *errorDesc = error.localizedDescription;
  dispatch_async(dispatch_get_main_queue(), ^{
    FeeddoReactNativeApnsModule *module = sActiveApnsModule;
    if (module && errorDesc.length > 0) {
      [module emitErrorEvent:errorDesc];
    }
  });

  if (sOrigDidFailIMP) {
    sOrigDidFailIMP(self, _cmd, application, error);
  }
}

@implementation FeeddoReactNativeApnsModule

RCT_EXPORT_MODULE(FeeddoReactNativeApns);

+ (BOOL)requiresMainQueueSetup {
  return YES;
}

- (instancetype)init {
  if (self = [super init]) {
    _foregroundAlert = NO;
    _foregroundBadge = YES;
    _foregroundSound = NO;
    sActiveApnsModule = self;
  }
  return self;
}

- (NSArray<NSString *> *)supportedEvents {
  return @[
    @"FeeddoApnsToken",
    @"FeeddoApnsError",
    @"FeeddoApnsNotificationOpened",
    @"FeeddoApnsForegroundNotification"
  ];
}

- (void)startObserving {
  self.hasListeners = YES;
  sActiveApnsModule = self;
}

- (void)stopObserving {
  self.hasListeners = NO;
}

- (void)emitTokenEvent:(NSString *)token {
  if (self.hasListeners && token.length > 0) {
    [self sendEventWithName:@"FeeddoApnsToken" body:token];
  }
}

- (void)emitErrorEvent:(NSString *)message {
  if (self.hasListeners && message.length > 0) {
    [self sendEventWithName:@"FeeddoApnsError" body:message];
  }
}

- (void)installAppDelegateHooksIfNeeded {
  if (sApnsHooksInstalled) return;
  id<UIApplicationDelegate> delegate = UIApplication.sharedApplication.delegate;
  if (!delegate) return;
  Class delegateClass = [delegate class];

  SEL regSel = @selector(application:didRegisterForRemoteNotificationsWithDeviceToken:);
  Method regMethod = class_getInstanceMethod(delegateClass, regSel);
  if (regMethod) {
    IMP orig = method_getImplementation(regMethod);
    if (orig != (IMP)FeeddoSwizzledDidRegister) {
      sOrigDidRegisterIMP = (void (*)(id, SEL, UIApplication *, NSData *))orig;
      method_setImplementation(regMethod, (IMP)FeeddoSwizzledDidRegister);
    }
  } else {
    class_addMethod(delegateClass, regSel, (IMP)FeeddoSwizzledDidRegister, "v@:@@");
  }

  SEL failSel = @selector(application:didFailToRegisterForRemoteNotificationsWithError:);
  Method failMethod = class_getInstanceMethod(delegateClass, failSel);
  if (failMethod) {
    IMP orig = method_getImplementation(failMethod);
    if (orig != (IMP)FeeddoSwizzledDidFail) {
      sOrigDidFailIMP = (void (*)(id, SEL, UIApplication *, NSError *))orig;
      method_setImplementation(failMethod, (IMP)FeeddoSwizzledDidFail);
    }
  } else {
    class_addMethod(delegateClass, failSel, (IMP)FeeddoSwizzledDidFail, "v@:@@");
  }

  sApnsHooksInstalled = YES;
}

- (void)setupNotificationCenterDelegate {
  UNUserNotificationCenter *center = [UNUserNotificationCenter currentNotificationCenter];
  if (center.delegate && center.delegate != self) {
    self.previousCenterDelegate = center.delegate;
  }
  center.delegate = self;
}

// MARK: - UNUserNotificationCenterDelegate

- (void)userNotificationCenter:(UNUserNotificationCenter *)center
       willPresentNotification:(UNNotification *)notification
         withCompletionHandler:(void (^)(UNNotificationPresentationOptions))completionHandler {
  BOOL isPush = [notification.request.trigger isKindOfClass:[UNPushNotificationTrigger class]];
  if (isPush) {
    NSDictionary *payload = FeeddoNormalizeNotificationPayload(notification.request.content.userInfo);
    dispatch_async(dispatch_get_main_queue(), ^{
      if (self.hasListeners) {
        [self sendEventWithName:@"FeeddoApnsForegroundNotification" body:payload];
      }
    });

    UNNotificationPresentationOptions options = UNNotificationPresentationOptionNone;
    if (self.foregroundBadge) {
      options |= UNNotificationPresentationOptionBadge;
    }
    if (self.foregroundSound) {
      options |= UNNotificationPresentationOptionSound;
    }
    if (self.foregroundAlert) {
      if (@available(iOS 14.0, *)) {
        options |= (UNNotificationPresentationOptionBanner | UNNotificationPresentationOptionList);
      } else {
#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wdeprecated-declarations"
        options |= UNNotificationPresentationOptionAlert;
#pragma clang diagnostic pop
      }
    }
    completionHandler(options);
    return;
  }

  id<UNUserNotificationCenterDelegate> prev = self.previousCenterDelegate;
  if (prev && [prev respondsToSelector:@selector(userNotificationCenter:willPresentNotification:withCompletionHandler:)]) {
    [prev userNotificationCenter:center willPresentNotification:notification withCompletionHandler:completionHandler];
  } else {
    UNNotificationPresentationOptions options = UNNotificationPresentationOptionNone;
    if (self.foregroundBadge) options |= UNNotificationPresentationOptionBadge;
    if (self.foregroundSound) options |= UNNotificationPresentationOptionSound;
    if (self.foregroundAlert) {
      if (@available(iOS 14.0, *)) {
        options |= (UNNotificationPresentationOptionBanner | UNNotificationPresentationOptionList);
      } else {
#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wdeprecated-declarations"
        options |= UNNotificationPresentationOptionAlert;
#pragma clang diagnostic pop
      }
    }
    completionHandler(options);
  }
}

- (void)userNotificationCenter:(UNUserNotificationCenter *)center
didReceiveNotificationResponse:(UNNotificationResponse *)response
         withCompletionHandler:(void (^)(void))completionHandler {
  BOOL isPush = [response.notification.request.trigger isKindOfClass:[UNPushNotificationTrigger class]];
  if (isPush) {
    NSDictionary *payload = FeeddoNormalizeNotificationPayload(response.notification.request.content.userInfo);
    dispatch_async(dispatch_get_main_queue(), ^{
      if (self.hasListeners && sApnsInitialized) {
        [self sendEventWithName:@"FeeddoApnsNotificationOpened" body:payload];
      } else {
        sPendingInitialNotification = payload;
      }
    });
    completionHandler();
    return;
  }

  id<UNUserNotificationCenterDelegate> prev = self.previousCenterDelegate;
  if (prev && [prev respondsToSelector:@selector(userNotificationCenter:didReceiveNotificationResponse:withCompletionHandler:)]) {
    [prev userNotificationCenter:center didReceiveNotificationResponse:response withCompletionHandler:completionHandler];
  } else {
    completionHandler();
  }
}

// MARK: - React Native Methods

RCT_EXPORT_METHOD(initialize:(BOOL)autoRegister
                  resolver:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject) {
  dispatch_async(dispatch_get_main_queue(), ^{
    sActiveApnsModule = self;
    sApnsInitialized = YES;
    [self installAppDelegateHooksIfNeeded];
    [self setupNotificationCenterDelegate];

    if (autoRegister) {
      [[UIApplication sharedApplication] registerForRemoteNotifications];
    }

    NSDictionary *initial = sPendingInitialNotification;
    sPendingInitialNotification = nil;

    NSMutableDictionary *response = [NSMutableDictionary dictionary];
    if (sCachedApnsToken) {
      response[@"token"] = sCachedApnsToken;
    }
    if (initial) {
      response[@"initialNotification"] = initial;
    }
    resolve(response);
  });
}

RCT_EXPORT_METHOD(requestNotificationPermissions:(NSDictionary *)args
                  resolver:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject) {
  UNAuthorizationOptions options = 0;
  BOOL alert = args[@"alert"] ? [args[@"alert"] boolValue] : YES;
  BOOL badge = args[@"badge"] ? [args[@"badge"] boolValue] : YES;
  BOOL sound = args[@"sound"] ? [args[@"sound"] boolValue] : YES;
  BOOL provisional = args[@"provisional"] ? [args[@"provisional"] boolValue] : NO;
  BOOL criticalAlert = args[@"criticalAlert"] ? [args[@"criticalAlert"] boolValue] : NO;

  if (alert) options |= UNAuthorizationOptionAlert;
  if (badge) options |= UNAuthorizationOptionBadge;
  if (sound) options |= UNAuthorizationOptionSound;
  if (provisional) {
    if (@available(iOS 12.0, *)) {
      options |= UNAuthorizationOptionProvisional;
    }
  }
  if (criticalAlert) {
    if (@available(iOS 12.0, *)) {
      options |= UNAuthorizationOptionCriticalAlert;
    }
  }
  if (options == 0) {
    options = (UNAuthorizationOptionAlert | UNAuthorizationOptionBadge | UNAuthorizationOptionSound);
  }

  [[UNUserNotificationCenter currentNotificationCenter] requestAuthorizationWithOptions:options
                                                                      completionHandler:^(BOOL granted, NSError * _Nullable error) {
    if (granted) {
      dispatch_async(dispatch_get_main_queue(), ^{
        [[UIApplication sharedApplication] registerForRemoteNotifications];
      });
    }
    dispatch_async(dispatch_get_main_queue(), ^{
      resolve(@{
        @"granted": @(granted),
        @"error": error ? error.localizedDescription : [NSNull null]
      });
    });
  }];
}

RCT_EXPORT_METHOD(getNotificationSettings:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject) {
  [[UNUserNotificationCenter currentNotificationCenter] getNotificationSettingsWithCompletionHandler:^(UNNotificationSettings * _Nonnull settings) {
    NSString *statusStr = @"notDetermined";
    switch (settings.authorizationStatus) {
      case UNAuthorizationStatusAuthorized:
        statusStr = @"authorized";
        break;
      case UNAuthorizationStatusDenied:
        statusStr = @"denied";
        break;
      case UNAuthorizationStatusNotDetermined:
        statusStr = @"notDetermined";
        break;
      case UNAuthorizationStatusProvisional:
        statusStr = @"provisional";
        break;
      default:
        if (@available(iOS 14.0, *)) {
          if (settings.authorizationStatus == UNAuthorizationStatusEphemeral) {
            statusStr = @"ephemeral";
          } else {
            statusStr = @"unknown";
          }
        } else {
          statusStr = @"unknown";
        }
        break;
    }

    dispatch_async(dispatch_get_main_queue(), ^{
      resolve(@{
        @"authorizationStatus": statusStr,
        @"soundEnabled": @(settings.soundSetting == UNNotificationSettingEnabled),
        @"badgeEnabled": @(settings.badgeSetting == UNNotificationSettingEnabled),
        @"alertEnabled": @(settings.alertSetting == UNNotificationSettingEnabled)
      });
    });
  }];
}

RCT_EXPORT_METHOD(getDeviceToken:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject) {
  resolve(sCachedApnsToken ?: [NSNull null]);
}

RCT_EXPORT_METHOD(getInitialNotification:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject) {
  dispatch_async(dispatch_get_main_queue(), ^{
    NSDictionary *initial = sPendingInitialNotification;
    sPendingInitialNotification = nil;
    resolve(initial ?: [NSNull null]);
  });
}

RCT_EXPORT_METHOD(registerForRemoteNotifications:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject) {
  dispatch_async(dispatch_get_main_queue(), ^{
    [self installAppDelegateHooksIfNeeded];
    [[UIApplication sharedApplication] registerForRemoteNotifications];
    resolve(sCachedApnsToken ?: [NSNull null]);
  });
}

RCT_EXPORT_METHOD(unregisterForRemoteNotifications:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject) {
  dispatch_async(dispatch_get_main_queue(), ^{
    sCachedApnsToken = nil;
    [[UIApplication sharedApplication] unregisterForRemoteNotifications];
    resolve(@(YES));
  });
}

RCT_EXPORT_METHOD(setForegroundNotificationPresentationOptions:(NSDictionary *)args
                  resolver:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject) {
  dispatch_async(dispatch_get_main_queue(), ^{
    self.foregroundAlert = args[@"alert"] ? [args[@"alert"] boolValue] : NO;
    self.foregroundBadge = args[@"badge"] ? [args[@"badge"] boolValue] : YES;
    self.foregroundSound = args[@"sound"] ? [args[@"sound"] boolValue] : NO;
    resolve(@(YES));
  });
}

@end
