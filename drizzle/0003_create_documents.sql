CREATE TABLE `documents` (
	`id` integer PRIMARY KEY NOT NULL,
	`type` text NOT NULL,
	`document_number` text,
	`comment` text,
	`employee_id` integer NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`employee_id`) REFERENCES `employees`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `movements` (
	`document_id` integer NOT NULL,
	`product_id` integer NOT NULL,
	`quantity_thousandths` integer NOT NULL,
	PRIMARY KEY(`document_id`, `product_id`),
	FOREIGN KEY (`document_id`) REFERENCES `documents`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `movements_product_id_document_id_index` ON `movements` (`product_id`,`document_id`);