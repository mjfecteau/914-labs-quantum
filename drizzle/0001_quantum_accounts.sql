CREATE TABLE `quantum_account_binding` (
	`account_id` text PRIMARY KEY NOT NULL,
	`owner_subject` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `quantum_account_binding_owner_subject_unique` ON `quantum_account_binding` (`owner_subject`);--> statement-breakpoint
CREATE TABLE `quantum_bridge_nonces` (
	`nonce` text PRIMARY KEY NOT NULL,
	`expires` integer NOT NULL
);
