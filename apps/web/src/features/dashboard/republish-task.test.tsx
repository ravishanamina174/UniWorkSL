import {beforeAll,afterEach,expect,it,vi} from "vitest";
import {cleanup,fireEvent,render,screen,waitFor} from "@testing-library/react";
import type {Task} from "@uniwork/api-contracts";
import {RepublishTask} from "./republish-task";
const {request,push}=vi.hoisted(()=>({request:vi.fn(),push:vi.fn()}));
vi.mock("./use-api",()=>({useAuthenticatedApi:()=>request}));
vi.mock("next/navigation",()=>({useRouter:()=>({push,back:vi.fn(),refresh:vi.fn()})}));
vi.mock("./task-form",()=>({TaskForm:()=> <div>Editable task form</div>}));
beforeAll(()=>{HTMLDialogElement.prototype.showModal=function(){this.open=true;};HTMLDialogElement.prototype.close=function(){this.open=false;};});
afterEach(()=>{cleanup();request.mockReset();push.mockReset();});
it("republishes through the new-task API and navigates to its new ID",async()=>{
 request.mockResolvedValueOnce({eligible:true,republishedTaskId:null,reason:"New task"}).mockResolvedValueOnce({taskId:"new-id"});
 const task={taskId:"old-id",status:"CANCELLED",title:"Task",description:"Work",taskDateTime:"2027-01-01T09:00:00",amountLkr:500,requiredSkills:["Gardening"],locationAddress:"Colombo",latitude:6.9,longitude:79.8} as Task;
 render(<RepublishTask task={task}/>);fireEvent.click(await screen.findByRole("button",{name:"Republish"}));
 fireEvent.click(screen.getByRole("button",{name:"Confirm & publish new task"}));
 await waitFor(()=>expect(push).toHaveBeenCalledWith("/dashboard/tasks/new-id"));
 expect(request.mock.calls[1][0]).toBe("/api/v1/poster/tasks/old-id/republish");
 expect(JSON.parse(request.mock.calls[1][1].body).taskDateTime).toBe("2027-01-01T09:00");
 expect(task.status).toBe("CANCELLED");
});
it("direct cancellations offer a fresh agreement instead of republication",async()=>{
 request.mockResolvedValue({eligible:false,republishedTaskId:null,reason:"Send a new Direct Task offer"});
 render(<RepublishTask task={{taskId:"direct",taskDateTime:"2027-01-01T09:00:00"} as Task}/>);
 expect(await screen.findByText("Send a new Direct Task offer")).toBeInTheDocument();
 expect(screen.queryByRole("button",{name:"Republish"})).not.toBeInTheDocument();
});
