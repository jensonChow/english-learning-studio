#import "Speaking.h"
#import <Cocoa/Cocoa.h>

typedef void (^Reply)(id, NSString *);

@interface Speaking ()
@property(nonatomic,strong) NSURL *root;
@property(nonatomic,strong) AVAudioRecorder *recorder;
@property(nonatomic,strong) NSMutableDictionary *current;
@property(nonatomic,strong) NSMutableDictionary<NSString *,NSTask *> *jobs;
@property BOOL requesting;
@end

@implementation Speaking
- (instancetype)init {
    if ((self=[super init])) {
        NSURL *support=[NSFileManager.defaultManager URLsForDirectory:NSApplicationSupportDirectory inDomains:NSUserDomainMask].firstObject;
        _root=[support URLByAppendingPathComponent:@"app.englishlearningstudio/Speaking" isDirectory:YES];
        _jobs=[NSMutableDictionary new];
    }
    return self;
}
- (NSURL *)file:(NSString *)uid name:(NSString *)name {
    return [[self.root URLByAppendingPathComponent:uid isDirectory:YES] URLByAppendingPathComponent:name];
}
- (NSDictionary *)read:(NSURL *)url {
    NSData *data=[NSData dataWithContentsOfURL:url];
    return data ? [NSJSONSerialization JSONObjectWithData:data options:0 error:nil] : nil;
}
- (BOOL)persist:(NSDictionary *)info {
    NSData *data=[NSJSONSerialization dataWithJSONObject:info options:0 error:nil];
    return [data writeToURL:[self file:info[@"id"] name:@"take.json"] options:NSDataWritingAtomic error:nil];
}
- (void)start:(NSDictionary *)request reply:(Reply)reply {
    if(self.current || self.requesting){reply(nil,@"已有录音正在进行。");return;}
    NSString *topic=request[@"topic"], *mode=request[@"mode"];
    if(![topic isKindOfClass:NSString.class] || ![@[@"answer",@"word"] containsObject:mode] || ![request[@"round"] isKindOfClass:NSNumber.class]){reply(nil,@"请选择题目和轮次。");return;}
    self.requesting=YES;
    [AVCaptureDevice requestAccessForMediaType:AVMediaTypeAudio completionHandler:^(BOOL granted){
        dispatch_async(dispatch_get_main_queue(),^{
            self.requesting=NO;
            if(!granted){reply(nil,@"请在系统设置的「隐私与安全性 → 麦克风」允许「英语学习工作台」录音，然后重试。");return;}
            NSString *uid=NSUUID.UUID.UUIDString;
            NSURL *wav=[self file:uid name:@"answer.wav"];
            NSError *error=nil;
            if(![NSFileManager.defaultManager createDirectoryAtURL:wav.URLByDeletingLastPathComponent withIntermediateDirectories:YES attributes:nil error:&error]){reply(nil,error.localizedDescription);return;}
            NSDictionary *format=@{AVFormatIDKey:@(kAudioFormatLinearPCM),AVSampleRateKey:@16000,AVNumberOfChannelsKey:@1,AVLinearPCMBitDepthKey:@16,AVLinearPCMIsFloatKey:@NO,AVLinearPCMIsBigEndianKey:@NO};
            AVAudioRecorder *rec=[[AVAudioRecorder alloc] initWithURL:wav settings:format error:&error];
            rec.delegate=self;
            NSMutableDictionary *info=[@{@"id":uid,@"topic":topic,@"round":request[@"round"],@"mode":mode,@"term":request[@"term"]?:@"",@"date":@(NSDate.date.timeIntervalSince1970),@"state":@"interrupted"} mutableCopy];
            info[@"prompt"]=request[@"prompt"]?:@"";
            if([mode isEqual:@"answer"] && [@[@"full",@"script",@"keywords",@"points",@"none"] containsObject:request[@"hint"]?:@""])
                info[@"hint"]=request[@"hint"];
            info[@"parent"]=request[@"parent"]?:@"";
            for(NSString *key in @[@"scenario",@"setting",@"interviewer"])
                if([request[key] isKindOfClass:NSString.class] && [request[key] length] && [request[key] length]<600) info[key]=request[key];
            if(![self persist:info] || ![rec record]){
                [NSFileManager.defaultManager removeItemAtURL:wav.URLByDeletingLastPathComponent error:nil];
                reply(nil,error.localizedDescription?:@"麦克风未能开始录音，请检查输入设备和可用空间。");return;
            }
            self.current=info;self.recorder=rec;reply(info,nil);
        });
    }];
}
- (NSDictionary *)finish:(BOOL)interrupted {
    if(!self.current)return nil;
    NSMutableDictionary *info=self.current;
    info[@"duration"]=@(self.recorder.currentTime);
    self.recorder.delegate=nil;
    [self.recorder stop];
    self.recorder=nil;self.current=nil;
    info[@"state"]=interrupted?@"interrupted":@"saved";
    [self persist:info];
    return info;
}
- (void)audioRecorderEncodeErrorDidOccur:(AVAudioRecorder *)recorder error:(NSError *)error {
    if(recorder==self.recorder)[self finish:YES];
}
- (void)audioRecorderDidFinishRecording:(AVAudioRecorder *)recorder successfully:(BOOL)flag {
    if(recorder==self.recorder)[self finish:YES];
}
- (void)worker:(NSString *)op info:(NSDictionary *)info options:(NSDictionary *)options reply:(Reply)reply {
    NSString *uid=info[@"id"];
    if(self.jobs[uid]) {reply(nil,@"本条录音正在分析，请稍后重试。");return;}
    NSURL *base=[NSBundle.mainBundle.resourceURL URLByAppendingPathComponent:@"Lesson/speaking"];
    NSTask *task=[NSTask new]; task.executableURL=[NSURL fileURLWithPath:@"/usr/bin/python3"];
    task.arguments=@[@"-I",[base URLByAppendingPathComponent:@"analyze.py"].path,op,[self file:uid name:@"answer.wav"].path,
                     info[@"mode"],info[@"term"]?:@"",[options[@"offset"] stringValue]?:@"0",info[@"prompt"]?:options[@"question"]?:@"",
                     ([options[@"script"] isKindOfClass:NSString.class] && [options[@"script"] length]<20000) ? options[@"script"] : @""];
    NSPipe *out=[NSPipe pipe];task.standardOutput=out;task.standardError=[NSFileHandle fileHandleWithNullDevice];
    NSError *error=nil;
    if(![task launchAndReturnError:&error]){reply(nil,error.localizedDescription);return;}
    self.jobs[uid]=task;
    dispatch_async(dispatch_get_global_queue(QOS_CLASS_USER_INITIATED,0),^{
        NSData *data=[out.fileHandleForReading readDataToEndOfFile];[task waitUntilExit];
        NSDictionary *value=[NSJSONSerialization JSONObjectWithData:data options:0 error:nil];
        dispatch_async(dispatch_get_main_queue(),^{
            [self.jobs removeObjectForKey:uid];
            if(!value || value[@"error"]){reply(nil,value[@"error"]?:@"本地分析中断，录音已保留，可以重试。");return;}
            if(( [op isEqual:@"review"] || [op isEqual:@"followup"] ) && ![data writeToURL:[self file:uid name:([op isEqual:@"review"]?@"review.json":@"followup.json")] options:NSDataWritingAtomic error:nil]){
                reply(nil,@"无法保存分析结果，请检查磁盘空间。");return;
            }
            reply(value,nil);
        });
    });
}
- (void)listenBatch:(NSDictionary *)request reply:(Reply)reply {
    NSString *job=@"listening-coach";
    NSDictionary *batch=request[@"batch"];
    NSData *input=[batch isKindOfClass:NSDictionary.class] ? [NSJSONSerialization dataWithJSONObject:batch options:0 error:nil] : nil;
    if(!input || input.length>64000 || self.jobs[job]) { reply(nil,@"归纳任务暂不可用"); return; }
    NSURL *script=[NSBundle.mainBundle.resourceURL URLByAppendingPathComponent:@"Lesson/speaking/listening_coach.py"];
    NSTask *task=[NSTask new];task.executableURL=[NSURL fileURLWithPath:@"/usr/bin/python3"];
    task.arguments=@[@"-I",script.path];
    NSPipe *out=[NSPipe pipe],*in=[NSPipe pipe];
    task.standardOutput=out;task.standardInput=in;task.standardError=NSFileHandle.fileHandleWithNullDevice;
    if(![task launchAndReturnError:nil]){reply(nil,@"归纳服务未启动");return;}
    self.jobs[job]=task;
    dispatch_async(dispatch_get_global_queue(QOS_CLASS_UTILITY,0),^{
        [in.fileHandleForWriting writeData:input error:nil];
        [in.fileHandleForWriting closeFile];
        NSData *result=[out.fileHandleForReading readDataToEndOfFile];[task waitUntilExit];
        id value=result.length?[NSJSONSerialization JSONObjectWithData:result options:0 error:nil]:nil;
        dispatch_async(dispatch_get_main_queue(),^{
            [self.jobs removeObjectForKey:job];reply(value?:@{@"issue":@"network"},nil);
        });
    });
}
- (void)userContentController:(WKUserContentController *)controller didReceiveScriptMessage:(WKScriptMessage *)message replyHandler:(Reply)reply {
    if(!message.frameInfo.isMainFrame || !message.frameInfo.request.URL.isFileURL || ![message.body isKindOfClass:NSDictionary.class]){reply(nil,@"无效请求");return;}
    NSDictionary *r=message.body;NSString *op=r[@"op"];
    if([op isEqual:@"listenBatch"]){[self listenBatch:r reply:reply];return;}
    if([op isEqual:@"start"]){[self start:r reply:reply];return;}
    if([op isEqual:@"list"]){
        NSMutableArray *rows=[NSMutableArray new];
        NSArray *dirs=[NSFileManager.defaultManager contentsOfDirectoryAtPath:self.root.path error:nil];
        for(NSString *uid in dirs){
            NSDictionary *v=[self read:[self file:uid name:@"take.json"]];
            if(!v || [self.current[@"id"] isEqual:uid])continue;
            // The question list marks which answers have been reviewed, so each row says whether its review exists.
            NSMutableDictionary *row=[v mutableCopy];
            row[@"reviewed"]=@([NSFileManager.defaultManager fileExistsAtPath:[self file:uid name:@"review.json"].path]);
            // A single-word take carries its score, so the word drill can list every attempt without opening each one.
            if([v[@"mode"] isEqual:@"word"]){
                NSDictionary *scored=[self read:[self file:uid name:@"review.json"]];
                if([scored[@"word"] isKindOfClass:NSDictionary.class])row[@"result"]=scored[@"word"];
            }
            [rows addObject:row];
        }
        [rows sortUsingDescriptors:@[[NSSortDescriptor sortDescriptorWithKey:@"date" ascending:NO]]];
        reply(rows,nil);return;
    }
    NSString *uid=r[@"id"];
    if(![uid isKindOfClass:NSString.class] || ![[NSUUID alloc] initWithUUIDString:uid]){reply(nil,@"无效的录音编号");return;}
    NSDictionary *info=[self read:[self file:uid name:@"take.json"]];
    if(!info){reply(nil,@"找不到这条录音");return;}
    BOOL active=[self.current[@"id"] isEqual:uid];
    if([op isEqual:@"stop"]){reply(active?[self finish:NO]:info,nil);return;}
    if([op isEqual:@"live"]){if(active)[self worker:op info:info options:r reply:reply];else reply(@{@"ended":@YES},nil);return;}
    if(active){reply(nil,@"请先结束录音。");return;}
    if([op isEqual:@"open"]){
        NSData *wav=[NSData dataWithContentsOfURL:[self file:uid name:@"answer.wav"] options:NSDataReadingMappedIfSafe error:nil];
        if(!wav){reply(nil,@"无法读取录音。");return;}
        reply(@{@"audio":[wav base64EncodedStringWithOptions:0],@"review":[self read:[self file:uid name:@"review.json"]]?:NSNull.null},nil);return;
    }
    if([op isEqual:@"followup"]){
        if([info[@"mode"] isEqual:@"word"] || [info[@"round"] integerValue]>=2){reply(nil,@"请选择主问题或第一轮追问的一遍回答。");return;}
        NSDictionary *saved=[self read:[self file:uid name:@"followup.json"]];
        if(saved){reply(saved,nil);return;}
        [self worker:op info:info options:r reply:reply];return;
    }
    if([op isEqual:@"review"]){[self worker:op info:info options:r reply:reply];return;}
    if([op isEqual:@"remove"] && !self.jobs[uid]){
        BOOL ok=[NSFileManager.defaultManager removeItemAtURL:[self file:uid name:@"answer.wav"].URLByDeletingLastPathComponent error:nil];
        reply(ok?@YES:nil,ok?nil:@"删除失败");return;
    }
    reply(nil,@"操作暂不可用");
}
- (void)shutdown {
    [self finish:YES];
    for(NSTask *task in self.jobs.allValues) if(task.running)[task terminate];
}
@end
