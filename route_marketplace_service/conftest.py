# This conftest lives inside the package. Put the repo root (the parent of this
# package) on sys.path so `import route_marketplace_service...` resolves when
# running `pytest` from the repo root OR from inside route_marketplace_service/.
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
