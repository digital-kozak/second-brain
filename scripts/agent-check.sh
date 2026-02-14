#!/usr/bin/env bash
# Agent task checker for Second Brain
# Run this to see what tasks are available

echo "🧠 Second Brain - Agent Task Board"
echo "==================================="
echo ""

APP_DIR="/home/shapi/.openclaw/workspace/second-brain/app"
cd "$APP_DIR" || exit 1

# Check if we're in a git repo
if [ ! -d ".git" ]; then
    echo "❌ Error: Not a git repository"
    exit 1
fi

# Show current branch
echo "📍 Current branch: $(git branch --show-current)"
echo ""

# Check for uncommitted changes
if ! git diff-index --quiet HEAD --; then
    echo "⚠️  Warning: You have uncommitted changes"
    git status --short
    echo ""
fi

# Show task board
echo "📋 Task Board:"
echo "--------------"
cat TASK-BOARD.md | grep -A 100 "### Ready"
echo ""

# Show recent commits
echo "📝 Recent commits:"
echo "-----------------"
git log --oneline -5
echo ""

# Check build status
echo "🔨 Checking build status..."
if npm run build 2>&1 | grep -q "Compiled successfully"; then
    echo "✅ Build: PASS"
else
    echo "❌ Build: FAIL - Run 'npm run build' to see errors"
fi
echo ""

# Show next steps
echo "👉 Next Steps:"
echo "-------------"
echo "1. Read AGENT-GUIDE.md for workflow"
echo "2. Pick a task from Ready column in TASK-BOARD.md"
echo "3. Read the task spec in tasks/TASK-XXX.md"
echo "4. Create feature branch and start development"
echo ""
echo "🚀 Ready to work!"
