const ROLE_HOME = {
	personel: '/personel',
	manager: '/manager'
} as const;

export function homeFor(role?: string | null) {
	return ROLE_HOME[role as keyof typeof ROLE_HOME] ?? '/sign-in';
}
