#import <Cocoa/Cocoa.h>
#import "Speaking.h"
#import <WebKit/WebKit.h>
#import <UniformTypeIdentifiers/UniformTypeIdentifiers.h>

@interface PracticeApp : NSObject <NSApplicationDelegate, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler, WKScriptMessageHandlerWithReply, NSToolbarDelegate>
@property(nonatomic,strong) NSSegmentedControl *tabs;
@property(nonatomic,strong) NSToolbarItem *back;
@property(nonatomic,copy) NSString *backTarget;
@property(nonatomic,strong) Speaking *speaking;
@property(nonatomic,strong) NSWindow *window;
@property(nonatomic,strong) WKWebView *web;
// On macOS 26 and later the slim player and the listening tabs are AppKit's own: a glass view that
// floats over the page, and a segmented control at the right of the toolbar, on the same row as the
// module tabs. The page keeps its own versions for older systems and for the browser.
@property(nonatomic,strong) NSView *player;
@property(nonatomic,strong) NSButton *playButton;
@property(nonatomic,strong) NSButton *markButton;
@property(nonatomic,strong) NSButton *resumeButton;
@property(nonatomic,strong) NSTextField *clock;
@property(nonatomic,strong) NSTextField *track;
@property(nonatomic,strong) NSSegmentedControl *studyTabs;
@property(nonatomic,strong) NSToolbarItem *studyItem;
@end

// Each listening material saves under its own key.
static NSString *practiceKey(id lesson) {
    if (![lesson isKindOfClass:NSString.class] || ![lesson length] || [lesson length] > 200) return nil;
    return [@"practice:" stringByAppendingString:lesson];
}

static void saveSnapshot(id snapshot) {
    if (![snapshot isKindOfClass:NSDictionary.class] || ![NSJSONSerialization isValidJSONObject:snapshot]) return;
    NSData *data = [NSJSONSerialization dataWithJSONObject:snapshot options:0 error:nil];
    NSString *key = practiceKey(snapshot[@"lesson"]);
    if (data && key) [NSUserDefaults.standardUserDefaults setObject:data forKey:key];
}

@implementation PracticeApp

- (void)applicationDidFinishLaunching:(NSNotification *)notification {
    // Standard menus: without an Edit menu, copy and paste do not reach the page's text fields.
    NSMenu *menu = [NSMenu new];
    NSMenu *appMenu = [NSMenu new];
    [appMenu addItemWithTitle:@"关于英语学习工作台" action:@selector(orderFrontStandardAboutPanel:) keyEquivalent:@""];
    [appMenu addItem:NSMenuItem.separatorItem];
    [appMenu addItemWithTitle:@"隐藏英语学习工作台" action:@selector(hide:) keyEquivalent:@"h"];
    [appMenu addItemWithTitle:@"隐藏其他" action:@selector(hideOtherApplications:) keyEquivalent:@"h"].keyEquivalentModifierMask = NSEventModifierFlagCommand | NSEventModifierFlagOption;
    [appMenu addItemWithTitle:@"全部显示" action:@selector(unhideAllApplications:) keyEquivalent:@""];
    [appMenu addItem:NSMenuItem.separatorItem];
    [appMenu addItemWithTitle:@"退出英语学习工作台" action:@selector(terminate:) keyEquivalent:@"q"];
    [menu addItemWithTitle:@"" action:nil keyEquivalent:@""].submenu = appMenu;
    NSMenu *editMenu = [[NSMenu alloc] initWithTitle:@"编辑"];
    [editMenu addItemWithTitle:@"撤销" action:NSSelectorFromString(@"undo:") keyEquivalent:@"z"];
    [editMenu addItemWithTitle:@"重做" action:NSSelectorFromString(@"redo:") keyEquivalent:@"Z"];
    [editMenu addItem:NSMenuItem.separatorItem];
    [editMenu addItemWithTitle:@"剪切" action:@selector(cut:) keyEquivalent:@"x"];
    [editMenu addItemWithTitle:@"拷贝" action:@selector(copy:) keyEquivalent:@"c"];
    [editMenu addItemWithTitle:@"粘贴" action:@selector(paste:) keyEquivalent:@"v"];
    [editMenu addItemWithTitle:@"全选" action:@selector(selectAll:) keyEquivalent:@"a"];
    [menu addItemWithTitle:@"编辑" action:nil keyEquivalent:@""].submenu = editMenu;
    NSMenu *viewMenu = [[NSMenu alloc] initWithTitle:@"显示"];
    NSArray *modules = @[@"学习首页", @"精听", @"泛听", @"口语"];
    for (NSInteger i = 0; i < 4; i++)
        [viewMenu addItemWithTitle:modules[i] action:@selector(chooseModule:) keyEquivalent:[NSString stringWithFormat:@"%ld", (long)i + 1]].tag = i;
    [viewMenu addItem:NSMenuItem.separatorItem];
    [viewMenu addItemWithTitle:@"返回全部列表" action:@selector(goBack:) keyEquivalent:@"["];
    [menu addItemWithTitle:@"显示" action:nil keyEquivalent:@""].submenu = viewMenu;
    NSMenu *windowMenu = [[NSMenu alloc] initWithTitle:@"窗口"];
    [windowMenu addItemWithTitle:@"最小化" action:@selector(performMiniaturize:) keyEquivalent:@"m"];
    [windowMenu addItemWithTitle:@"缩放" action:@selector(performZoom:) keyEquivalent:@""];
    [windowMenu addItemWithTitle:@"关闭" action:@selector(performClose:) keyEquivalent:@"w"];
    [menu addItemWithTitle:@"窗口" action:nil keyEquivalent:@""].submenu = windowMenu;
    NSApp.mainMenu = menu;
    NSApp.windowsMenu = windowMenu;

    // Seven renderings of the willow mark take turns, three days each (the cycle is anchored to 2026-12-04); the page shows the same one.
    // Days are counted in the local time zone, so the change lands at the learner's midnight.
    NSCalendar *calendar = [NSCalendar calendarWithIdentifier:NSCalendarIdentifierGregorian];
    calendar.timeZone = NSTimeZone.localTimeZone;
    NSDateComponents *start = [NSDateComponents new]; start.year = 2026; start.month = 12; start.day = 4;
    NSInteger days = [calendar components:NSCalendarUnitDay fromDate:[calendar dateFromComponents:start] toDate:[calendar startOfDayForDate:NSDate.date] options:0].day;
    NSInteger icon = (((days >= 0 ? days : days - 2) / 3 + 3) % 7 + 7) % 7 + 1;
    NSImage *dock = [[NSImage alloc] initWithContentsOfURL:[NSBundle.mainBundle.resourceURL URLByAppendingPathComponent:[NSString stringWithFormat:@"Lesson/icons/dock-%ld.png", (long)icon]]];
    if (dock) NSApp.applicationIconImage = dock;

    WKWebViewConfiguration *config = [WKWebViewConfiguration new];
    [config.userContentController addUserScript:[[WKUserScript alloc] initWithSource:[NSString stringWithFormat:@"window.dailyIcon = %ld;", (long)icon]
            injectionTime:WKUserScriptInjectionTimeAtDocumentStart forMainFrameOnly:YES]];
    self.speaking=[Speaking new];
    [config.userContentController addScriptMessageHandlerWithReply:self.speaking contentWorld:WKContentWorld.pageWorld name:@"spoken"];
    config.mediaTypesRequiringUserActionForPlayback = WKAudiovisualMediaTypeNone;
    [config.userContentController addScriptMessageHandler:self name:@"practice"];
    // The module tabs live in the window toolbar; the page hides its own header and reports which module is showing.
    [config.userContentController addScriptMessageHandler:self name:@"chrome"];
    [config.userContentController addUserScript:[[WKUserScript alloc] initWithSource:@"document.documentElement.classList.add('native-chrome');"
            injectionTime:WKUserScriptInjectionTimeAtDocumentStart forMainFrameOnly:YES]];
    [config.userContentController addScriptMessageHandler:self name:@"importPractice"];
    if (@available(macOS 26.0, *)) {
        [config.userContentController addScriptMessageHandler:self name:@"player"];
        [config.userContentController addUserScript:[[WKUserScript alloc] initWithSource:@"document.documentElement.classList.add('native-player','native-tabs');"
                injectionTime:WKUserScriptInjectionTimeAtDocumentStart forMainFrameOnly:YES]];
    }
    [config.userContentController addScriptMessageHandlerWithReply:self contentWorld:WKContentWorld.pageWorld name:@"store"];
    self.web = [[WKWebView alloc] initWithFrame:NSZeroRect configuration:config];
    self.web.navigationDelegate = self;
    // Vertical-only app: keep the elastic bounce at top and bottom, never left or right (bit mask of CGRectEdge values).
    SEL bands = NSSelectorFromString(@"_setRubberBandingEnabled:");
    if ([self.web respondsToSelector:bands]) {
        NSUInteger edges = (1 << CGRectMinYEdge) | (1 << CGRectMaxYEdge);
        NSInvocation *call = [NSInvocation invocationWithMethodSignature:[self.web methodSignatureForSelector:bands]];
        call.selector = bands; call.target = self.web; [call setArgument:&edges atIndex:2]; [call invoke];
    }
    self.web.allowsBackForwardNavigationGestures = NO;
    self.web.UIDelegate = self;
    self.window = [[NSWindow alloc] initWithContentRect:NSMakeRect(0, 0, 1150, 780)
        styleMask:NSWindowStyleMaskTitled|NSWindowStyleMaskClosable|NSWindowStyleMaskMiniaturizable|NSWindowStyleMaskResizable
        backing:NSBackingStoreBuffered defer:NO];
    self.window.releasedWhenClosed = NO;
    self.window.title = @"英语学习工作台";
    self.window.minSize = NSMakeSize(440, 420);
    self.window.contentView = self.web;
    if (@available(macOS 26.0, *)) [self buildNativeControls];
    self.tabs = [NSSegmentedControl segmentedControlWithLabels:@[@"学习首页", @"精听", @"泛听", @"口语"]
        trackingMode:NSSegmentSwitchTrackingSelectOne target:self action:@selector(switchModule:)];
    self.tabs.segmentDistribution = NSSegmentDistributionFillEqually;
    self.tabs.selectedSegment = 0;
    for (NSInteger i = 0; i < 4; i++) [self.tabs setWidth:88 forSegment:i];
    NSToolbar *toolbar = [[NSToolbar alloc] initWithIdentifier:@"Modules"];
    toolbar.delegate = self;
    toolbar.displayMode = NSToolbarDisplayModeIconOnly;
    toolbar.allowsUserCustomization = NO;
    if (@available(macOS 13.0, *)) toolbar.centeredItemIdentifiers = [NSSet setWithObject:@"tabs"];
    self.window.toolbar = toolbar;
    self.window.toolbarStyle = NSWindowToolbarStyleUnified;
    [self.window center];
    [self.window setFrameAutosaveName:@"PracticeWindow"];
    [self.window makeKeyAndOrderFront:nil];
    [NSApp activateIgnoringOtherApps:YES];
    NSURL *folder = [NSBundle.mainBundle.resourceURL URLByAppendingPathComponent:@"Lesson" isDirectory:YES];
    void (^open)(void) = ^{ [self.web loadFileURL:[folder URLByAppendingPathComponent:@"index.html"] allowingReadAccessToURL:folder]; };
    // After an update, drop WebKit's cached copies of the previous build's pages before loading. Saved practice is not touched.
    NSString *build = [NSBundle.mainBundle objectForInfoDictionaryKey:@"CFBundleVersion"];
    if ([[NSUserDefaults.standardUserDefaults stringForKey:@"loadedBuild"] isEqual:build]) { open(); return; }
    NSSet *caches = [NSSet setWithArray:@[WKWebsiteDataTypeDiskCache, WKWebsiteDataTypeMemoryCache, WKWebsiteDataTypeFetchCache, WKWebsiteDataTypeOfflineWebApplicationCache]];
    [WKWebsiteDataStore.defaultDataStore removeDataOfTypes:caches modifiedSince:NSDate.distantPast completionHandler:^{
        [NSUserDefaults.standardUserDefaults setObject:build forKey:@"loadedBuild"];
        open();
    }];
}

- (void)webView:(WKWebView *)view decidePolicyForNavigationAction:(WKNavigationAction *)action
        decisionHandler:(void (^)(WKNavigationActionPolicy))decide {
    NSURL *url = action.request.URL;
    if (action.navigationType == WKNavigationTypeLinkActivated && [url.scheme isEqual:@"https"]) {
        [NSWorkspace.sharedWorkspace openURL:url];
        decide(WKNavigationActionPolicyCancel);
    } else {
        decide(url.isFileURL ? WKNavigationActionPolicyAllow : WKNavigationActionPolicyCancel);
    }
}

- (void)webView:(WKWebView *)webView runJavaScriptConfirmPanelWithMessage:(NSString *)message initiatedByFrame:(WKFrameInfo *)frame completionHandler:(void (^)(BOOL))completionHandler {
    NSAlert *alert=[NSAlert new];alert.messageText=message;
    [alert addButtonWithTitle:@"取消"];[alert addButtonWithTitle:@"删除"];
    [alert beginSheetModalForWindow:self.window completionHandler:^(NSModalResponse choice){completionHandler(choice==NSAlertSecondButtonReturn);}];
}
- (void)userContentController:(WKUserContentController *)controller didReceiveScriptMessage:(WKScriptMessage *)message replyHandler:(void (^)(id, NSString *))reply {
    NSDictionary *request = [message.body isKindOfClass:NSDictionary.class] ? message.body : nil;
    if (!message.frameInfo.isMainFrame || !message.frameInfo.request.URL.isFileURL || ![request[@"op"] isEqual:@"load"]) { reply(nil, @"无效请求"); return; }
    NSMutableDictionary *found = [NSMutableDictionary new];
    for (id lesson in [request[@"lessons"] isKindOfClass:NSArray.class] ? request[@"lessons"] : @[]) {
        NSString *key = practiceKey(lesson);
        NSData *data = key ? [NSUserDefaults.standardUserDefaults dataForKey:key] : nil;
        id value = data ? [NSJSONSerialization JSONObjectWithData:data options:0 error:nil] : nil;
        if ([value isKindOfClass:NSDictionary.class]) found[lesson] = value;
    }
    reply(found, nil);
}
- (NSButton *)barButton:(NSString *)title symbol:(NSString *)symbol action:(SEL)action {
    NSButton *button = symbol ? [NSButton buttonWithImage:[NSImage imageWithSystemSymbolName:symbol accessibilityDescription:title] target:self action:action]
                              : [NSButton buttonWithTitle:title target:self action:action];
    // The page keeps the keyboard, so Space still marks after a button here is pressed.
    button.refusesFirstResponder = YES;
    button.toolTip = title;
    return button;
}
- (void)buildNativeControls API_AVAILABLE(macos(26.0)) {
    // The page fills the window; the player is a second layer over its foot.
    NSView *root = [NSView new];
    self.web.translatesAutoresizingMaskIntoConstraints = NO;
    [root addSubview:self.web];
    self.window.contentView = root;

    self.playButton = [self barButton:@"播放或暂停" symbol:@"play.fill" action:@selector(playerPlay:)];
    self.playButton.bordered = NO;
    self.playButton.symbolConfiguration = [NSImageSymbolConfiguration configurationWithPointSize:15 weight:NSFontWeightSemibold];
    self.clock = [NSTextField labelWithString:@"00:00 / 00:00"];
    self.clock.font = [NSFont monospacedDigitSystemFontOfSize:13 weight:NSFontWeightMedium];
    self.track = [NSTextField labelWithString:@""];
    self.track.font = [NSFont systemFontOfSize:13];
    self.track.textColor = NSColor.secondaryLabelColor;
    self.track.lineBreakMode = NSLineBreakByTruncatingTail;
    [self.track setContentCompressionResistancePriority:NSLayoutPriorityDefaultLow forOrientation:NSLayoutConstraintOrientationHorizontal];
    [self.track setContentHuggingPriority:1 forOrientation:NSLayoutConstraintOrientationHorizontal];
    self.resumeButton = [self barButton:@"返回练习位置" symbol:nil action:@selector(playerResume:)];
    self.resumeButton.borderShape = NSControlBorderShapeCapsule;
    self.resumeButton.hidden = YES;
    self.markButton = [self barButton:@"标记没听懂" symbol:nil action:@selector(playerMark:)];
    self.markButton.borderShape = NSControlBorderShapeCapsule;
    self.markButton.tintProminence = NSTintProminencePrimary;
    self.markButton.toolTip = @"标记没听懂（空格）";
    for (NSButton *button in @[self.resumeButton, self.markButton]) button.controlSize = NSControlSizeLarge;

    NSStackView *row = [NSStackView stackViewWithViews:@[self.playButton, self.clock, self.track, self.resumeButton, self.markButton]];
    row.orientation = NSUserInterfaceLayoutOrientationHorizontal;
    row.alignment = NSLayoutAttributeCenterY;
    row.spacing = 10;
    row.edgeInsets = NSEdgeInsetsMake(0, 16, 0, 10);
    row.translatesAutoresizingMaskIntoConstraints = NO;
    NSGlassEffectView *glass = [NSGlassEffectView new];
    glass.cornerRadius = 26;
    glass.contentView = row;
    glass.translatesAutoresizingMaskIntoConstraints = NO;
    glass.hidden = YES;
    [root addSubview:glass];
    self.player = glass;
    NSLayoutConstraint *wide = [glass.widthAnchor constraintEqualToConstant:680];
    wide.priority = NSLayoutPriorityDefaultHigh;
    [NSLayoutConstraint activateConstraints:@[
        [self.web.leadingAnchor constraintEqualToAnchor:root.leadingAnchor], [self.web.trailingAnchor constraintEqualToAnchor:root.trailingAnchor],
        [self.web.topAnchor constraintEqualToAnchor:root.topAnchor], [self.web.bottomAnchor constraintEqualToAnchor:root.bottomAnchor],
        [glass.centerXAnchor constraintEqualToAnchor:root.centerXAnchor], [glass.bottomAnchor constraintEqualToAnchor:root.bottomAnchor constant:-14],
        [glass.heightAnchor constraintEqualToConstant:52], wide, [glass.widthAnchor constraintLessThanOrEqualToAnchor:root.widthAnchor constant:-48],
        [row.leadingAnchor constraintEqualToAnchor:glass.leadingAnchor], [row.trailingAnchor constraintEqualToAnchor:glass.trailingAnchor],
        [row.topAnchor constraintEqualToAnchor:glass.topAnchor], [row.bottomAnchor constraintEqualToAnchor:glass.bottomAnchor],
        [self.playButton.widthAnchor constraintEqualToConstant:30]]];

    // The three views of a listening material sit in the toolbar itself, to the right of the module
    // tabs: one row of controls, not two. Nothing else shares that corner, so they never move.
    self.studyTabs = [NSSegmentedControl segmentedControlWithLabels:@[@"选段", @"标记与复习", @"词汇与语法"]
        trackingMode:NSSegmentSwitchTrackingSelectOne target:self action:@selector(switchStudy:)];
    self.studyTabs.refusesFirstResponder = YES;
}
- (void)press:(NSString *)element {
    [self.web evaluateJavaScript:[NSString stringWithFormat:@"document.getElementById('%@').click()", element] completionHandler:nil];
    [self.window makeFirstResponder:self.web];
}
- (void)playerPlay:(id)sender { [self press:@"mini-play"]; }
- (void)playerMark:(id)sender { [self press:@"mini-mark"]; }
- (void)playerResume:(id)sender { [self press:@"mini-resume"]; }
- (void)switchStudy:(NSSegmentedControl *)sender {
    NSArray *ids = @[@"listen-chapters", @"listen-review", @"listen-vocab"];
    if (sender.selectedSegment >= 0 && sender.selectedSegment < 3) [self press:ids[sender.selectedSegment]];
}
- (void)showModuleAtIndex:(NSInteger)index {
    NSArray *ids = @[@"tab-home", @"tab-listen", @"tab-wide", @"tab-speak"];
    [self.web evaluateJavaScript:[NSString stringWithFormat:@"document.getElementById('%@').click();window.scrollTo(0,0);chromeState()", ids[index]] completionHandler:nil];
}
- (void)switchModule:(NSSegmentedControl *)sender { [self showModuleAtIndex:sender.selectedSegment]; }
- (void)chooseModule:(NSMenuItem *)sender { [self showModuleAtIndex:sender.tag]; }
// From an open material or scenario, back leads to the page that lists them all.
- (void)goBack:(id)sender {
    if (self.backTarget.length) [self.web evaluateJavaScript:[NSString stringWithFormat:@"showModule('%@')", self.backTarget] completionHandler:nil];
}
- (BOOL)validateMenuItem:(NSMenuItem *)item {
    if (item.action == @selector(chooseModule:)) return [self.tabs isEnabledForSegment:item.tag];
    if (item.action == @selector(goBack:)) return self.backTarget.length > 0;
    return YES;
}
- (NSArray<NSToolbarItemIdentifier> *)toolbarDefaultItemIdentifiers:(NSToolbar *)toolbar {
    if (self.studyTabs) return @[@"back", NSToolbarFlexibleSpaceItemIdentifier, @"tabs", NSToolbarFlexibleSpaceItemIdentifier, @"study"];
    return @[@"back", NSToolbarFlexibleSpaceItemIdentifier, @"tabs", NSToolbarFlexibleSpaceItemIdentifier];
}
- (NSArray<NSToolbarItemIdentifier> *)toolbarAllowedItemIdentifiers:(NSToolbar *)toolbar { return [self toolbarDefaultItemIdentifiers:toolbar]; }
- (NSToolbarItem *)toolbar:(NSToolbar *)toolbar itemForItemIdentifier:(NSToolbarItemIdentifier)identifier willBeInsertedIntoToolbar:(BOOL)flag {
    if ([identifier isEqual:@"back"]) {
        NSToolbarItem *back = [[NSToolbarItem alloc] initWithItemIdentifier:identifier];
        back.image = [NSImage imageWithSystemSymbolName:@"chevron.left" accessibilityDescription:@"返回"];
        back.label = @"返回"; back.toolTip = @"返回"; back.bordered = YES; back.navigational = YES;
        back.target = self; back.action = @selector(goBack:); back.autovalidates = NO; back.enabled = NO;
        if (@available(macOS 15.0, *)) back.hidden = YES;
        self.back = back;
        return back;
    }
    if ([identifier isEqual:@"study"]) {
        NSToolbarItem *item = [[NSToolbarItem alloc] initWithItemIdentifier:identifier];
        item.label = @"精听内容";
        item.view = self.studyTabs;
        if (@available(macOS 15.0, *)) item.hidden = YES;
        self.studyItem = item;
        return item;
    }
    if (![identifier isEqual:@"tabs"]) return nil;
    NSToolbarItem *item = [[NSToolbarItem alloc] initWithItemIdentifier:identifier];
    item.label = @"学习模块";
    item.view = self.tabs;
    return item;
}
- (void)showError:(NSString *)message {
    NSAlert *alert = [NSAlert new];
    alert.messageText = @"导入记录失败";
    alert.informativeText = message;
    [alert addButtonWithTitle:@"好"];
    [alert beginSheetModalForWindow:self.window completionHandler:nil];
}

- (void)userContentController:(WKUserContentController *)controller didReceiveScriptMessage:(WKScriptMessage *)message {
    if (!message.frameInfo.isMainFrame || !message.frameInfo.request.URL.isFileURL) return;
    if ([message.name isEqual:@"chrome"]) {
        NSDictionary *state = [message.body isKindOfClass:NSDictionary.class] ? message.body : nil;
        NSInteger tab = [state[@"tab"] isKindOfClass:NSNumber.class] ? [state[@"tab"] integerValue] : -1;
        if (tab >= 0 && tab < 4) self.tabs.selectedSegment = tab;
        // Recording locks the other modules in the page; mirror that here.
        NSArray *locked = [state[@"locked"] isKindOfClass:NSArray.class] ? state[@"locked"] : @[];
        for (NSInteger i = 0; i < 4; i++) [self.tabs setEnabled:![locked containsObject:@(i)] forSegment:i];
        // The window says where you are: its subtitle names the open material or scenario, and the back button leads to the full list.
        self.window.subtitle = [state[@"place"] isKindOfClass:NSString.class] ? state[@"place"] : @"";
        // While the page is locked (recording, analysing) the back button stays in place and only goes dim,
        // so the title beside it does not shift.
        NSString *target = [state[@"back"] isKindOfClass:NSString.class] ? state[@"back"] : @"";
        BOOL known = [@[@"listening-shelf", @"extensive-shelf", @"speaking-shelf"] containsObject:target];
        self.backTarget = known && !locked.count ? target : @"";
        self.back.enabled = self.backTarget.length > 0;
        self.back.toolTip = [target isEqual:@"speaking-shelf"] ? @"全部场景" : [target isEqual:@"extensive-shelf"] ? @"全部素材" : @"全部资料";
        if (@available(macOS 15.0, *)) self.back.hidden = !known;
        // The listening tabs follow the page: which view is open, how many places are marked, and
        // whether blind listening has put review and vocabulary away.
        NSDictionary *study = [state[@"study"] isKindOfClass:NSDictionary.class] ? state[@"study"] : nil;
        if (self.studyTabs) {
            if (@available(macOS 15.0, *)) self.studyItem.hidden = study == nil;
            NSUInteger view = study ? [@[@"chapters", @"review", @"vocabulary"] indexOfObject:study[@"view"] ?: @""] : NSNotFound;
            if (view != NSNotFound) self.studyTabs.selectedSegment = view;
            NSString *count = [study[@"count"] isKindOfClass:NSString.class] ? study[@"count"] : @"";
            count = [count stringByReplacingOccurrencesOfString:@" 处" withString:@""];
            [self.studyTabs setLabel:count.length ? [@"标记与复习 " stringByAppendingString:count] : @"标记与复习" forSegment:1];
            [self.studyTabs sizeToFit];
            BOOL blind = [study[@"blind"] boolValue] || locked.count;
            for (NSInteger i = 0; i < 3; i++) [self.studyTabs setEnabled:!(blind && i) forSegment:i];
        }
        return;
    }
    if ([message.name isEqual:@"player"]) {
        NSDictionary *state = [message.body isKindOfClass:NSDictionary.class] ? message.body : nil;
        if (!self.player || !state) return;
        self.player.hidden = ![state[@"shown"] boolValue];
        self.playButton.image = [NSImage imageWithSystemSymbolName:[state[@"playing"] boolValue] ? @"pause.fill" : @"play.fill" accessibilityDescription:@"播放或暂停"];
        self.clock.stringValue = [NSString stringWithFormat:@"%@ / %@", state[@"clock"] ?: @"00:00", state[@"total"] ?: @""];
        self.track.stringValue = [state[@"title"] isKindOfClass:NSString.class] ? state[@"title"] : @"";
        self.resumeButton.hidden = ![state[@"resume"] boolValue];
        return;
    }
    if ([message.name isEqual:@"practice"]) {
        saveSnapshot(message.body);
        return;
    }
    NSOpenPanel *panel = [NSOpenPanel openPanel];
    panel.allowedContentTypes = @[UTTypeJSON];
    panel.prompt = @"导入";
    [panel beginSheetModalForWindow:self.window completionHandler:^(NSModalResponse response) {
        if (response != NSModalResponseOK) return;
        NSData *file = [NSData dataWithContentsOfURL:panel.URL];
        id data = file ? [NSJSONSerialization JSONObjectWithData:file options:0 error:nil] : nil;
        if (![data isKindOfClass:NSDictionary.class]) { [self showError:@"请选择网页版导出的 JSON 记录。"]; return; }
        [self.web callAsyncJavaScript:@"importPractice(data)" arguments:@{@"data":data}
            inFrame:nil inContentWorld:WKContentWorld.pageWorld completionHandler:^(id result, NSError *error) {
                if (error) [self showError:@"请选择本集从网页版导出的有效记录。"];
            }];
    }];
}
- (NSApplicationTerminateReply)applicationShouldTerminate:(NSApplication *)app {
    [self.speaking shutdown];
    if (!self.web) return NSTerminateNow;
    // Finish the last save before disconnecting WebKit, including a quit during excerpt playback.
    __block BOOL replied = NO;
    void (^finish)(id) = ^(id snapshot) {
        if (replied) return;
        replied = YES;
        saveSnapshot(snapshot);
        [app replyToApplicationShouldTerminate:YES];
    };
    [self.web evaluateJavaScript:@"snapshot()" completionHandler:^(id snapshot, NSError *error) {
        finish(error ? nil : snapshot);
    }];
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, NSEC_PER_SEC), dispatch_get_main_queue(), ^{ finish(nil); });
    return NSTerminateLater;
}

- (void)applicationWillTerminate:(NSNotification *)notification {
    WKUserContentController *controller = self.web.configuration.userContentController;
    [controller removeScriptMessageHandlerForName:@"practice"];
    [controller removeScriptMessageHandlerForName:@"chrome"];
    [controller removeScriptMessageHandlerForName:@"store" contentWorld:WKContentWorld.pageWorld];
    [controller removeScriptMessageHandlerForName:@"importPractice"];
    if (@available(macOS 26.0, *)) [controller removeScriptMessageHandlerForName:@"player"];
    [controller removeScriptMessageHandlerForName:@"spoken" contentWorld:WKContentWorld.pageWorld];
    [controller removeAllUserScripts];
    self.web.navigationDelegate = nil;
    [self.web stopLoading];
    self.window.contentView = nil;
    self.web = nil;
    self.window = nil;
}

- (BOOL)applicationShouldTerminateAfterLastWindowClosed:(NSApplication *)app { return YES; }
@end

int main(int argc, const char *argv[]) {
    @autoreleasepool {
        NSApplication *app = NSApplication.sharedApplication;
        PracticeApp *delegate = [PracticeApp new];
        [app setActivationPolicy:NSApplicationActivationPolicyRegular];
        app.delegate = delegate;
        [app run];
        (void)delegate.window;
    }
    return 0;
}
