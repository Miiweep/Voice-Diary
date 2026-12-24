const recordBtn = document.getElementById("recordBtn");
const pauseBtn = document.getElementById("recordBtn1");
const finishBtn = document.getElementById("recordBtn2");
const div =document.getElementById("showAudioClips");
const datePicker =document.getElementById("datePicker");
const leftArrow =document.getElementById("leftArrow");
const rightArrow =document.getElementById("rightArrow");
const today=document.getElementById("today");

//renderClips call it to decide which clips to show; app's memory of the date
let selectedDate = dateview(Date.now());//day string; 

//it's what the user sees
datePicker.value = dateview(Date.now());//default picker's time

datePicker.addEventListener("change", (e)=>{
    selectedDate=datePicker.value;
    renderClip();
})

//date formatter; expects a number; turning a number into date string
function dateview(t){
    const dateObj=new Date(t);//t is a number from Date.now(); it creates a Date object
    const year = dateObj.getFullYear();
    const month = dateObj.getMonth()+1;
    const day=dateObj.getDate();

    const paddedY = String(year);
    const paddedM = String(month).padStart(2,"0");
    const paddedD = String(day).padStart(2,"0");
    
    return paddedY +"-"+paddedM +"-"+paddedD;
}

let db =null;
//indexedDB
const request = indexedDB.open("clipsDatabase",2);//version upgrade for the phone
//schema runs only the first time
request.onupgradeneeded =(e)=>{
    db = request.result;
    if(!db.objectStoreNames.contains("audioClips")){
        db.createObjectStore("audioClips",{keyPath:"createdAt"});
    }//guard; for computer to not create a store that exist; 
};
//runs on every page load
request.onsuccess =(e)=>{
    db =request.result;
    //second visit; page load and retrieve data from the disk/file
    const tx =db.transaction("audioClips","readonly");
    const store2 = tx.objectStore("audioClips");
    const load =store2.getAll();
    //without this, the result is still empty at this point, so after all set, it runs
    //it runs once when page load
    load.onsuccess = ()=>{
        allClips=load.result;
        renderClip();
        console.log(load.result);
    }   
}


function buttonDisplay(state){
    if(state ==="default/finished"){
        recordBtn.disabled =false;
        pauseBtn.disabled =true;
        finishBtn.disabled=true;
    }else if(state==="start"){
        recordBtn.disabled =true;
        pauseBtn.disabled =false;
        finishBtn.disabled=false;
    }else if(state ==="paused"){
        recordBtn.disabled =true;
        pauseBtn.disabled =false;//change text to continue
        finishBtn.disabled=false;
        pauseBtn.textContent="continue";
    }
}
buttonDisplay("default/finished");

let stream =null;//Init stream var so we can use anywhere
let recorder = null;
const constraints ={
    audio:true,//use your headphones, or be prepared for feedback
}
const allowMicPermission = async(e)=>{
    try{
        stream = await navigator.mediaDevices.getUserMedia(constraints);
    }catch{
        console.log("User denied access to constraints");
    }
}
let recordings =[];//chunks(result of choppoing sound every second)[piece1,piece2...]
let allClips=[];//invisible data(blob,audio file)

recordBtn.addEventListener("click", async(e)=>{
    if(stream===null){
        await allowMicPermission();//user only choose once
    }
    if(!stream) return;//early return function if stream var still null
    recordings =[];//keep each clip separate
    recorder = new MediaRecorder(stream);//start record if user allows permission; immediate effect not need pressing twcie
    console.log(recorder);
    recorder.ondataavailable=(e)=>{
        recordings.push(e.data);//e.data is a piece of the recording   
    }
    //onstop glue chunks into a blob
    recorder.onstop =(e)=>{
        const blob =new Blob(recordings,{type:recorder.mimeType});
        //create an object to store each clip
        const clipInfo={blob: blob, createdAt: Date.now()};
        //save blobs to allClips array
        allClips.push(clipInfo);
        renderClip();
        const batch = db.transaction("audioClips", "readwrite");//trannsaction permission slip
        const table = batch.objectStore("audioClips");
        const putRequest =table.put(clipInfo);
        putRequest.onerror =()=>{ console.log("Request Failed", putRequest.error);}
        putRequest.onsuccess=()=>{console.log("Request saved");}
        console.log(clipInfo.createdAt);
        

    }//just a note handler
    recorder.start();
    buttonDisplay("start");
    
})


finishBtn.addEventListener("click",(e)=>{
    console.log("Finished?")
    buttonDisplay("default/finished");
    recorder.stop();
})

pauseBtn.addEventListener("click",(e)=>{
    if(recorder.state ==="recording"){
         recorder.pause();
         buttonDisplay("start");
         pauseBtn.textContent="Continue Recording";
    }else if(recorder.state ==="paused"){
         pauseBtn.textContent="Pause Recording";
         recorder.resume();
         buttonDisplay("start");
    }
 })

//redraw function
function renderClip(){
    //clear what's already on page
    div.innerHTML ="";

    let visibleClips =allClips.filter(e=> dateview(e.createdAt)===selectedDate)//day string of this clip===selectedDate
    //strat a loop
    for(let clip of visibleClips){
        const audio =document.createElement("audio");//create audio element/tag
        const deleteBtn =document.createElement("button");
        deleteBtn.textContent="X";
        const url =URL.createObjectURL(clip.blob);//make url from clip.blob
        audio.src =url;
        audio.controls=true;
        deleteBtn.addEventListener("click",(e)=>{
            //is e not clip? not something we want to delete? true to keep; false to drop
            //arrow function with {} need return; without it, no need
            allClips = allClips.filter((e)=> e!==clip);
            //delete storage
            const tx=db.transaction("audioClips","readwrite");
            const store =tx.objectStore("audioClips");
            store.delete(clip.createdAt);//key is the value
            dateview(clip.createdAt);//function call clip.createAt is parameter(argument?)k
            renderClip();
            console.log(allClips.length);
            console.log(dateview(clip.createdAt));
        })
        div.appendChild(audio);//put the audio element in the div(shows)
        div.appendChild(deleteBtn);
    }
}

//later right/left arrow and today's button handler all call this
function for3BtnHandler(dayString){
    selectedDate =dayString;
    datePicker.value =dayString;
    renderClip();
    if(selectedDate===dateview(Date.now())){
        today.textContent="Today";
        recordBtn.disabled =false;
    }else{
        today.textContent ="Back to Today";
        recordBtn.disabled =true;
    }
}

leftArrow.addEventListener("click", (e)=>{
    const d= new Date(selectedDate+"T00:00");//date object
    const str=dateview(d.setDate(d.getDate()-1)); //convert number into string
    for3BtnHandler(str);
})

rightArrow.addEventListener("click", (e)=>{
    const d= new Date(selectedDate+"T00:00");//date object; T00..to make time local
    const str=dateview(d.setDate(d.getDate()+1));
    for3BtnHandler(str);
})

today.addEventListener("click",(e)=>{
    for3BtnHandler(dateview(Date.now()));
})
