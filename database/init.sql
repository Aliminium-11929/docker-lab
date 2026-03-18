CREATE DATABASE IF NOT EXISTS movie_watchlist;
USE movie_watchlist;

CREATE TABLE IF NOT EXISTS movies (
  id INT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  genre VARCHAR(100),
  year INT,
  rating DECIMAL(3,1),
  status ENUM('want_to_watch', 'watching', 'watched') DEFAULT 'want_to_watch',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

INSERT INTO movies (title, genre, year, rating, status) VALUES
  ('The Shawshank Redemption', 'Drama', 1994, 9.3, 'watched'),
  ('The Godfather', 'Crime', 1972, 9.2, 'watched'),
  ('The Dark Knight', 'Action', 2008, 9.0, 'watched'),
  ('Inception', 'Sci-Fi', 2010, 8.8, 'watching'),
  ('Interstellar', 'Sci-Fi', 2014, 8.6, 'want_to_watch'),
  ('Pulp Fiction', 'Crime', 1994, 8.9, 'want_to_watch'),
  ('The Matrix', 'Sci-Fi', 1999, 8.7, 'want_to_watch'),
  ('Parasite', 'Thriller', 2019, 8.5, 'want_to_watch');
