#include <errno.h>
#include <pwd.h>
#include <signal.h>
#include <spawn.h>
#include <stdlib.h>
#include <string.h>
#include <sys/wait.h>
#include <unistd.h>

extern char **environ;
extern int responsibility_spawnattrs_setdisclaim(posix_spawnattr_t *attributes, int disclaim);
static pid_t child;

static void forward(int sig) {
  if (child > 0) kill(child, sig);
}

static int run(const char *program, char *args[], const posix_spawnattr_t *attributes) {
  if (posix_spawn(&child, program, NULL, attributes, args, environ) != 0) return 127;
  int status;
  while (waitpid(child, &status, 0) < 0)
    if (errno != EINTR) return 70;
  return WIFEXITED(status) ? WEXITSTATUS(status) : 128 + WTERMSIG(status);
}

// macOS names whoever started a program, a terminal or an editor, so this starts itself again as nobody's child, the way launchd would.
static int run_as_itself(char *argv[]) {
  posix_spawnattr_t attributes;
  if (posix_spawnattr_init(&attributes) != 0) return 71;
  if (responsibility_spawnattrs_setdisclaim(&attributes, 1) != 0) return 71;
  argv[1] = "--directly";
  return run(argv[0], argv, &attributes);
}

// A child of this bundle, so macOS names Sidecar for it, run through the login shell, so the server gets the user's PATH.
static int run_in_shell(int argc, char *argv[]) {
  struct passwd *user = getpwuid(getuid());
  char *shell = user && user->pw_shell && *user->pw_shell ? user->pw_shell : "/bin/zsh";
  char **args = calloc(argc + 4, sizeof *args);
  if (!args) return 71;
  args[0] = shell;
  args[1] = "-ilc";
  args[2] = "exec \"$@\"";
  args[3] = "sidecar";
  for (int i = 1; i < argc; i++) args[i + 3] = argv[i];
  // ps names a program by the path it was started by, and the one given here is a link to the file with the server's name.
  char *server = realpath(argv[1], NULL);
  if (server) args[4] = server;
  return run(shell, args, NULL);
}

int main(int argc, char *argv[]) {
  if (argc < 2) return 64;
  signal(SIGTERM, forward);
  signal(SIGINT, forward);
  signal(SIGHUP, forward);
  if (argc > 2 && strcmp(argv[1], "--as-itself") == 0) return run_as_itself(argv);
  if (argc > 2 && strcmp(argv[1], "--directly") == 0) return run(argv[2], argv + 2, NULL);
  return run_in_shell(argc, argv);
}
