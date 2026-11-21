import React, { useState, useEffect, use } from 'react'
import './Schedule.css'
import { auth, db } from '../../../firebase'
import { collection, getDocs, doc, getDoc, setDoc } from 'firebase/firestore'
import { onAuthStateChanged } from 'firebase/auth'

const Schedule = () => {

  const [currentDay, setCurrentDay] = useState(new Date())
  const [employees, setEmployees] = useState([]) //Список сотрудников
  const [scheduleData, setScheduleData] = useState({}) //График

  const today = () => {
    setCurrentDay(new Date())
  }

  const prevWeek = () => {
    const newDate = new Date(currentDay)
    newDate.setDate(currentDay.getDate() - 7)
    setCurrentDay(newDate)
  }

  const nextWeek = () => {
    const newDate = new Date(currentDay)
    newDate.setDate(currentDay.getDate() + 7)
    setCurrentDay(newDate)
  }

  const date = new Date(currentDay)
  const dayOfWeek = date.getDay() === 0 ? 6 : date.getDay() - 1
  
  const startOfWeek = new Date(date)
  startOfWeek.setDate(date.getDate() - dayOfWeek)
  
  const endOfWeek = new Date(startOfWeek)
  endOfWeek.setDate(startOfWeek.getDate() + 6)

  const weekId = startOfWeek.toISOString().split('T')[0]

  const formatDate = (d) => {
    const day = d.getDate()
    const month = d.toLocaleString('en-EN', { month: 'short' })
    return `${day} ${month}`
  }

  useEffect(() => {
    const fetchAllEmployee = async() => {
      try{
        const copyBD = collection(db, 'users')
        const querySnapshot = await getDocs(copyBD)
        const employeeList = querySnapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data()
        }))
        setEmployees(employeeList)
      }catch(error){
        console.log(error.message)
      }
    }
    fetchAllEmployee()
  }, [])

  useEffect(() => {
    const fetchSchedule = async() => {
      try{
        const copyDB = doc(db, 'schedules', weekId)
        const getData = await getDoc(copyDB)
        if(getData.exists()){
          setScheduleData(getData.data().data || {})
        }else{
          setScheduleData({})
        }
      }catch(error){
        console.log(error.message)
      }
    }
    if(weekId){
      fetchSchedule()
    }
  }, [weekId])

  const weekDays = [];
  for(let i = 0; i < 7; i++){
    const d = new Date(startOfWeek)
    d.setDate(startOfWeek.getDate() + i)

    const dateString = d.toISOString().split('T')[0]

    weekDays.push({
      dateString: dateString,
      dayName: d.toLocaleString('en-EN', {weekday: 'short'}).toUpperCase(),
      dayNumber: d.getDate(),
      isToday: d.toLocaleString() === new Date().toDateString()
    })
  }

  

  return (
    <div className='scheduleWrapper'>
      <div className='blockTitleNav'>
        <h1>Schedule</h1>
        <div className='blockTitleNav__nav'>
          <div className='blockTitleNav__nav_weekNav'>
            <button 
              className='blockTitleNav__nav_weekNav_prevWeek'
              onClick={() => prevWeek()}  
            >{'<'}</button>
            <div>{formatDate(startOfWeek)} — {formatDate(endOfWeek)}, {new Date().getFullYear()}</div>
            <button 
              className='blockTitleNav__nav_weekNav_nextWeek'
              onClick={() => nextWeek()}  
            >{'>'}</button>
          </div>
          <button
            className='blockTitleNav__nav_today'
            onClick={() => today()}
          >Today</button>
        </div>
      </div>

      <div className='blockSchedule'>
        <div className='blockSchedule__boxContent'>
          <div className='blockSchedule__boxContent_header'>
            <p className='blockSchedule__boxContent_header_worker'>Employee</p>
            {weekDays.map((weekDays, index) => (
              <div className='blockSchedule__boxContent_header_days'>
                <p>{weekDays.dayName}</p>
                <p>{weekDays.dayNumber}</p>
              </div>
            ))}
          </div>

          <div className='blockSchedule__boxContent_content'>
            {employees.map((employee) => (
              <div className='blockSchedule__boxContent_content_nameEmployee'>
                <div className='blockSchedule__boxContent_content_nameEmployee_circle'>
                  <p>{employee.name.charAt(0)}</p>
                </div>
                <div>
                  <p>{employee.name}</p>
                  <p>{employee.role}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

export default Schedule