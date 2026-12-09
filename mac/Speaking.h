#import <WebKit/WebKit.h>
#import <AVFoundation/AVFoundation.h>

@interface Speaking : NSObject <WKScriptMessageHandlerWithReply, AVAudioRecorderDelegate>
- (void)shutdown;
@end
