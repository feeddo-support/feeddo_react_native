#import <React/RCTBridgeModule.h>
#import <React/RCTEventEmitter.h>

@interface FeeddoReactNativeModule : NSObject <RCTBridgeModule>
@end

@interface FeeddoReactNativeApnsModule : RCTEventEmitter <RCTBridgeModule>
@end
