#import <Foundation/Foundation.h>
#import <dlfcn.h>

@interface NSObject (IconServices)
- (instancetype)initWithBundleIdentifier:(NSString *)bundle;
- (instancetype)initWithSize:(CGSize)size scale:(CGFloat)scale;
- (id)generateImageWithDescriptor:(id)look;
@end

static int refuse(NSString *why) {
  fprintf(stderr, "%s\n", why.UTF8String);
  return 1;
}

// macOS keeps the first icon it drew for a bundle id, the one on notifications, in one picture for each of these sizes.
static int redraw(NSString *bundle) {
  Class icons = NSClassFromString(@"ISBundleIdentifierIcon");
  Class looks = NSClassFromString(@"ISImageDescriptor");
  BOOL isKnown = [icons instancesRespondToSelector:@selector(initWithBundleIdentifier:)] &&
                 [icons instancesRespondToSelector:@selector(generateImageWithDescriptor:)] &&
                 [looks instancesRespondToSelector:@selector(initWithSize:scale:)];
  if (!isKnown) return refuse(@"this macOS draws icons another way");
  id icon = [[icons alloc] initWithBundleIdentifier:bundle];
  for (NSNumber *points in @[ @16, @18, @24, @32, @128, @256, @512, @1024 ]) {
    for (NSNumber *scale in @[ @1, @2 ]) {
      CGSize size = CGSizeMake(points.doubleValue, points.doubleValue);
      id look = [[looks alloc] initWithSize:size scale:scale.doubleValue];
      if (![icon generateImageWithDescriptor:look])
        return refuse([NSString stringWithFormat:@"macOS drew no icon of %@ points for %@", points, bundle]);
    }
  }
  return 0;
}

int main(int count, char **words) {
  @autoreleasepool {
    if (count != 2) return refuse(@"name one bundle id");
    dlopen("/System/Library/PrivateFrameworks/IconServices.framework/IconServices", RTLD_NOW);
    return redraw(@(words[1]));
  }
}
