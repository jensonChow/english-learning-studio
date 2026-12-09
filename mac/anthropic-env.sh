# Source this file to load the app's Anthropic credential into the current shell.
ANTHROPIC_API_KEY="$(/usr/bin/security find-generic-password -s app.englishlearningstudio.anthropic -a ANTHROPIC_API_KEY -w)" && export ANTHROPIC_API_KEY
