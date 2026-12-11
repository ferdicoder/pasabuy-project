import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Menu, MessageSquare, Search, X } from 'lucide-react';
import pasabuyLogo from '../assets/pasabuy-logo.svg';
import { API } from '../config/api';
import { queryKeys } from '../config/queryKeys';
import { useSession } from '../hooks/useAPI';

import AvatarButton from './AvatarButton';
import NotifButton from './NotifButton';
import CreateButton from './CreateButton';


export default function Header(){
	const [isNavOpen, setIsNavOpen] = useState(false);
	const { data: user } = useSession<{ name: string }>(API.users.me, queryKeys.session);

	return (
		<header className="fixed top-0 right-0 left-0 z-20 border-b border-black/8 bg-[#fbfaf7]/95 shadow-sm backdrop-blur">
			<div className="mx-auto flex h-16 items-center gap-3 px-4 sm:h-20 sm:px-6 lg:px-8">
			<Link to="/home" aria-label="Pasabuy home" className="h-12 w-28 shrink-0 sm:w-32">
				<img
					src={pasabuyLogo}
					alt="Pasabuy logo"
					className="block h-full w-full object-contain"
				/>
			</Link>

			<nav className="hidden xl:flex xl:flex-1 xl:justify-center" aria-label="Main navigation">
				<ul className="flex w-fit flex-row items-center gap-5 whitespace-nowrap text-sm font-medium 2xl:gap-7">
					<li><Link to="/home">Home</Link></li>
					<li><Link to='/requests'>Requests</Link></li>
					<li><Link to='/trips'>Trips</Link></li>
					<li><Link to='/activities'>Activity</Link></li>
					<li><Link to='/transactions'>Transactions</Link></li>
				</ul>
			</nav>
			
			<div className="relative hidden min-w-36 max-w-60 flex-1 items-center rounded-md shadow-sm lg:flex">
				<Search
					size={20}
					strokeWidth={1.8}
					className="pointer-events-none absolute left-3 text-gray-500"
					aria-hidden="true"
				/>

				<input 
					type="text" 
					placeholder="Search Items, Location, People" 
					className="w-full rounded-md border border-black/10 bg-white/80 p-2 pl-10 text-sm outline-none placeholder:italic focus:border-[#ff6500]"
				/>
			</div>

			
			<div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-2">
				<CreateButton />

				<button
					type="button"
					aria-label="Open messages"
					className="hidden cursor-pointer rounded-full p-2 hover:bg-black/7 lg:inline-flex">
					<MessageSquare size={24} strokeWidth={1.8} />
				</button>

				<NotifButton />

				<AvatarButton username={user?.name ?? "Current User"}/>

				<button
					type="button"
					aria-label={isNavOpen ? "Close navigation" : "Open navigation"}
					aria-expanded={isNavOpen}
					onClick={() => setIsNavOpen((open) => !open)}
					className="inline-flex h-10 w-10 items-center justify-center rounded-full transition-colors hover:bg-[#fff0e7] xl:hidden"
				>
					{isNavOpen ? <X size={21} aria-hidden="true" /> : <Menu size={21} aria-hidden="true" />}
				</button>
				
			</div>
			</div>

			{isNavOpen && (
				<nav className="border-t border-black/8 bg-[#fbfaf7] px-4 py-3 shadow-md xl:hidden" aria-label="Mobile navigation">
					<ul className="mx-auto flex max-w-6xl flex-col sm:px-2">
						{[
							["Home", "/home"],
							["Requests", "/requests"],
							["Trips", "/trips"],
							["Activity", "/activities"],
							["Transactions", "/transactions"],
						].map(([label, path]) => (
							<li key={path}>
								<Link
									to={path}
									onClick={() => setIsNavOpen(false)}
									className="flex min-h-11 items-center rounded-lg px-3 text-sm font-medium transition-colors hover:bg-[#fff0e7]"
								>
									{label}
								</Link>
							</li>
						))}
					</ul>
				</nav>
			)}
		</header>
	)
}