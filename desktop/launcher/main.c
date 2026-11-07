#include <errno.h>
#include <pwd.h>
#include <signal.h>
#include <spawn.h>
#include <stdlib.h>
#include <sys/wait.h>
#include <unistd.h>

extern char **environ;
static pid_t child;

static void forward(int sig) {
  if (child > 0) kill(child, sig);
}

// A child of this bundle, so macOS names Sidecar for it, run through the login shell, so the server gets the user's PATH.
int main(int argc, char *argv[]) {
  if (argc < 2) return 64;
  struct passwd *user = getpwuid(getuid());
  char *shell = user && user->pw_shell && *user->pw_shell ? user->pw_shell : "/bin/zsh";
  char **args = calloc(argc + 4, sizeof *args);
  if (!args) return 71;
  args[0] = shell;
  args[1] = "-ilc";
  args[2] = "exec \"$@\"";
  args[3] = "sidecar";
  for (int i = 1; i < argc; i++) args[i + 3] = argv[i];
  signal(SIGTERM, forward);
  signal(SIGINT, forward);
  signal(SIGHUP, forward);
  if (posix_spawn(&child, shell, NULL, NULL, args, environ) != 0) return 127;
  int status;
  while (waitpid(child, &status, 0) < 0)
    if (errno != EINTR) return 70;
  return WIFEXITED(status) ? WEXITSTATUS(status) : 128 + WTERMSIG(status);
}
