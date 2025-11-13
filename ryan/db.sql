
-- Users
CREATE TABLE users (
`id` INT AUTO_INCREMENT PRIMARY KEY,
`username` VARCHAR(100) NOT NULL UNIQUE,
`password` VARCHAR(255) NOT NULL,
`role` ENUM('ADMIN','LIBRARIAN','USER') NOT NULL DEFAULT 'USER'
);

-- Books
CREATE TABLE books (
`id` INT PRIMARY KEY,
`title` VARCHAR(255) NOT NULL,
`category` VARCHAR(100),
`is_available` TINYINT(1) DEFAULT 1
);

-- Borrowed books (approved borrows)
CREATE TABLE borrowed_books (
`id` INT AUTO_INCREMENT PRIMARY KEY,
`book_id` INT NOT NULL,
`student_name` VARCHAR(255) NOT NULL,
`student_id` VARCHAR(100) NOT NULL,
`date_time` DATETIME NOT NULL,
FOREIGN KEY (`book_id`) REFERENCES `books` (`id`) ON DELETE CASCADE
);

-- Borrow requests (from users)
CREATE TABLE borrow_requests (`id` INT AUTO_INCREMENT PRIMARY KEY,
`book_id` INT NOT NULL,
`category` VARCHAR(100),
`student_name` VARCHAR(255) NOT NULL,
`student_id` VARCHAR(100) NOT NULL,
`date_time` DATETIME NOT NULL,
`status` ENUM('PENDING','APPROVED','DENIED') DEFAULT 'PENDING',
`action_by` VARCHAR(100),
`action_at` DATETIME,
FOREIGN KEY (`book_id`) REFERENCES `books` (`id`) ON DELETE CASCADE
);
