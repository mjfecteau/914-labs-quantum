CREATE TABLE `quantum_records` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`project` text NOT NULL,
	`kind` text NOT NULL,
	`payload` text NOT NULL,
	`updated` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `owner_project_idx` ON `quantum_records` (`owner`,`project`);--> statement-breakpoint
CREATE INDEX `owner_kind_idx` ON `quantum_records` (`owner`,`kind`);