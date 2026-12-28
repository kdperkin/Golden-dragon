using System;
namespace GoldenDragon {
    // Local, free-play scoring only. No stake, cash, account balance, or redemption.
    public static class GDSlotEngine {
        public const int Columns = 5, Rows = 3, Symbols = 6;
        public static int[,] Roll(Random random) {
            if (random == null) throw new ArgumentNullException(nameof(random));
            var grid = new int[Columns, Rows];
            for (int x = 0; x < Columns; x++)
                for (int y = 0; y < Rows; y++) grid[x,y] = random.Next(Symbols);
            return grid;
        }
        public static int Score(int[,] grid, out bool[,] matched) {
            if (grid == null || grid.GetLength(0) != Columns || grid.GetLength(1) != Rows)
                throw new ArgumentException("Expected five columns and three rows");
            matched = new bool[Columns, Rows];
            int total = 0;
            for (int x = 0; x < Columns; x++)
                for (int y = 0; y < Rows; y++)
                    if (grid[x,y] < 0 || grid[x,y] >= Symbols) throw new ArgumentException("Invalid symbol");
            for (int y = 0; y < Rows; y++) {
                int run = 1;
                while (run < Columns && grid[run,y] == grid[0,y]) run++;
                if (run < 3) continue;
                total += run == 3 ? 10 : run == 4 ? 25 : 60;
                for (int x = 0; x < run; x++) matched[x,y] = true;
            }
            return total;
        }
    }
}
