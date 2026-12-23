.PHONY: test sim sim-full clean

test:
	python3 tests/test_host.py

sim:
	./sim/run_sim.sh

sim-full:
	./sim/run_sim.sh full

clean:
	rm -f sim/*.vvp sim/vectors.txt
	find . -type d -name __pycache__ -prune -exec rm -rf {} +
