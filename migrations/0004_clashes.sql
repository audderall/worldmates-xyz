-- head-to-head results between two countries, stored once with a < b
CREATE TABLE clashes (
  a TEXT NOT NULL,
  b TEXT NOT NULL,
  a_wins INTEGER NOT NULL,
  b_wins INTEGER NOT NULL,
  draws INTEGER NOT NULL,
  PRIMARY KEY (a, b)
);
CREATE INDEX clashes_b ON clashes (b);
