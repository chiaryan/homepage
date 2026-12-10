import { Copy, LoaderCircleIcon, PowerIcon, User2 } from "lucide-react";
import { useEffect, type JSX } from "react"
import defaultIcon from "~/assets/default-icon.png"
import type { Route } from "./+types/page";
import { useFetcher, useRevalidator, type ClientActionFunction} from "react-router";
import { useDelayedStatus } from "./state";

type OfflineStatus = "paused" | "creating" | "starting" | "pausing";

type OnlineStatus = {
    motd: string;
    players: number;
    maxPlayers: number;
    icon?: string;
    url: string;
};

export type Status = OfflineStatus | OnlineStatus;

export async function clientLoader({}: Route.ClientLoaderArgs): Promise<Status> {
    
    const {status, ...json} = await getStatus();
    
    switch (status) {
        case "paused":
        case "creating":
        case "starting":
        case "pausing":
            return status;
        case "running":
            return {
                motd: json.motd,
                players: json.players,
                maxPlayers: json.max_players,
                url: json.url,
                ...(json.icon ? {icon: json.icon} : {}),
            };
        default:
            console.error("invalid response", json);
            throw new Error("invalid response")
    }
}
clientLoader.hydrate = true as const;

async function getStatus() {
    const res = await fetch(import.meta.env.VITE_API_URL, {
        mode: "cors",
        headers: { "Content-Type": "application/json" },
        method: "GET",
    });

    if (!res.ok) {
        return {status: "starting"};
    }
    return await res.json();
}

async function startServer() {
    return fetch(import.meta.env.VITE_API_URL, {
        headers: { "Content-Type": "application/json" },
        method: "POST",
    });
}
export const clientAction: ClientActionFunction = startServer;

export default function Page({loaderData: status} : Route.ComponentProps) {
    const {submit, state: fetcherState} = useFetcher();
    const {revalidate} = useRevalidator();
    if (fetcherState !== "idle") {
        status = "creating";
    }

    const displayStatus = useDelayedStatus(status);

    useEffect(() => {
        const i = setInterval(revalidate, 10000);
        return () => clearInterval(i);
    }, [])

    return (
        <main className="flex justify-center pt-8 pb-4">
            <div className="flex flex-col gap-4">
                {/* <div className="flex place-content-between items-center">
                    <div className="align-middle">Server Thing</div>
                </div> */}
                {
                    typeof displayStatus === "string" 
                        // ok since status must be on of the options
                        ? <OfflineServerCard status={displayStatus as OfflineStatus} startServer={() => {
                            return submit({}, {method: 'post'});
                        }}/> 
                        : "motd" in displayStatus
                            ? <OnlineServerCard status={displayStatus}/>
                            : <div className="w-xl h-36 bg-mist-400"/>
                }
            </div>
        </main>
    )
}

function OnlineServerCard({status}: {status: OnlineStatus}): JSX.Element {
    return <div className="flex w-xl h-36 border border-white p-2 font-mono text-xl">
        <div className="h-full aspect-square">
            <img src={status.icon ?? defaultIcon} className="size-full"/>
        </div>
        <div className="grow pl-4">
            <div className="flex place-content-between">
                <div className="flex gap-2">{status.url}<Copy className="cursor-pointer stroke-3 stroke-teal-100 active:scale-95 active:opacity-75" onClick={() => navigator.clipboard.writeText(status.url)}/></div>
                <div className="flex"><User2 className="mr-1"/> {status.players}/{status.maxPlayers}</div>
            </div>
            <div>
                {status.motd}
            </div>
        </div>
    </div>
}


function OfflineServerCard({status, startServer}: {status: OfflineStatus, startServer(): Promise<void>}): JSX.Element {
    const icon = status === "paused" ? <PowerIcon/> : <LoaderCircleIcon className="animate-spin"/>;
    const text = 
        status === "paused" ? "server paused" :
        status === "pausing" ? "stopping server" :
        status === "starting" ? "starting server" :
        status === "creating" ? "starting server" : undefined;
    const colour = 
        status === "paused" ? "bg-blue-500 hover:bg-blue-600" :
        status === "pausing" ? "bg-red-300" :
        status === "starting" ? "bg-blue-500" :
        status === "creating" ? "bg-blue-500" : undefined;
    
    
    return (
        <div className="flex justify-center items-center bg-mist-400 w-xl h-36">
            <button 
                disabled={status !== "paused"} 
                onClick={startServer} 
                className={`flex disabled:opacity-50 w-48 p-4 gap-2 rounded ${colour}`}
            >
                <div className="start">{icon}</div>
                <div className="grow text-center">{text}</div>
            </button>
        </div>
    )
}
