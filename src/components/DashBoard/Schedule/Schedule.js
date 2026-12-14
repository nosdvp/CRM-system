
import React, { useState, useEffect } from 'react'
import './Schedule.css'
import { auth, db } from '../../../firebase'
import {
  collection,
  getDocs,
  doc,
  getDoc,
  setDoc
} from 'firebase/firestore'
import { onAuthStateChanged } from 'firebase/auth'

const Schedule = () => {
  const [currentDay, setCurrentDay] = useState(new Date())
  const [employees, setEmployees] = useState([])
  const [scheduleData, setScheduleData] = useState({})

  const [userRole, setUserRole] = useState('')
  const [currentUserId, setCurrentUserId] = useState(null)

  // --- НАВИГАЦИЯ ---
  const today = () => setCurrentDay(new Date())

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

  // --- ВЫЧИСЛЕНИЕ ДАТ ---
  const date = new Date(currentDay)

  const dayOfWeek =
    date.getDay() === 0 ? 6 : date.getDay() - 1

  const startOfWeek = new Date(date)
  startOfWeek.setDate(date.getDate() - dayOfWeek)

  const endOfWeek = new Date(startOfWeek)
  endOfWeek.setDate(startOfWeek.getDate() + 6)

  const weekId = startOfWeek.toISOString().split('T')[0]

  const formatDate = (d) => {
    const day = d.getDate()
    const month = d.toLocaleString('en-EN', {
      month: 'short'
    })

    return `${day} ${month}`
  }

  // --- ПОЛУЧЕНИЕ ЮЗЕРА ---
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        setCurrentUserId(user.uid)

        try {
          const userDoc = await getDoc(
            doc(db, 'users', user.uid)
          )

          if (userDoc.exists()) {
            setUserRole(userDoc.data().role)
          }

        } catch (error) {
          console.log(error.message)
        }
      }
    })

    return () => unsubscribe()
  }, [])

  // --- ЗАГРУЗКА СОТРУДНИКОВ ---
  useEffect(() => {
    const fetchAllEmployee = async () => {
      try {
        const copyBD = collection(db, 'users')
        const querySnapshot = await getDocs(copyBD)

        const employeeList = querySnapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data()
        }))

        setEmployees(employeeList)

      } catch (error) {
        console.log(error.message)
      }
    }

    fetchAllEmployee()
  }, [])

  // --- ЗАГРУЗКА ГРАФИКА ---
  useEffect(() => {
    const fetchSchedule = async () => {
      try {
        const copyDB = doc(db, 'schedules', weekId)
        const getData = await getDoc(copyDB)

        if (getData.exists()) {
          setScheduleData(getData.data().data || {})
        } else {
          setScheduleData({})
        }

      } catch (error) {
        console.log(error.message)
      }
    }

    if (weekId) fetchSchedule()
  }, [weekId])

  // --- ГЕНЕРАЦИЯ ДНЕЙ ---
  const weekDays = []

  for (let i = 0; i < 7; i++) {
    const d = new Date(startOfWeek)
    d.setDate(startOfWeek.getDate() + i)

    const dateString = d.toISOString().split('T')[0]

    weekDays.push({
      dateString,
      dayName: d.toLocaleString('en-EN', {
        weekday: 'short'
      }).toUpperCase(),
      dayNumber: d.getDate(),
      isToday: d.toDateString() === new Date().toDateString()
    })
  }

  // --- ПРОВЕРКА ВЫБОРА ---
  let hasUserWish = false

  if (currentUserId && scheduleData[currentUserId]) {
    hasUserWish =
      Object.keys(scheduleData[currentUserId]).length > 0
  }

  // --- РУЧНОЙ КЛИК ---
  const handleCellClick = async (
    employeeId,
    dateString,
    currentShift,
    dayIndex,
    shiftPreference
  ) => {
    if (userRole === 'Customer Support') {
      if (employeeId !== currentUserId) return
      if (hasUserWish && currentShift === '') return
    }

    let shiftsCycle = ['', '09-17', '16-00', '00-08', 'off']

    if (shiftPreference === 'night') {
      shiftsCycle = ['', '00-08', 'off']
    }

    const currentIndex = shiftsCycle.indexOf(currentShift)
    const nextIndex = (currentIndex + 1) % shiftsCycle.length

    const newShift = shiftsCycle[nextIndex]

    if (newShift === '09-17' && dayIndex !== 6) {
      alert('Morning shift (09-17) can only be set on Sunday!')
      return
    }

    const newSchedule = { ...scheduleData }

    if (!newSchedule[employeeId]) {
      newSchedule[employeeId] = {}
    }

    if (newShift === '') {
      delete newSchedule[employeeId][dateString]

      if (Object.keys(newSchedule[employeeId]).length === 0) {
        delete newSchedule[employeeId]
      }

    } else {
      newSchedule[employeeId][dateString] = newShift
    }

    setScheduleData(newSchedule)

    try {
      await setDoc(
        doc(db, 'schedules', weekId),
        { data: newSchedule },
        { merge: true }
      )

    } catch (error) {
      console.error('Ошибка сохранения:', error)
    }
  }

  // ==================================================
  // --- ПРОВЕРКА РАБОЧИХ ДНЕЙ И ОТДЫХА ---
  // ==================================================

  const checkRest = (shifts) => {
    let workStreak = 0
    let offStreak = 2
    let hasWorked = false

    for (const shift of shifts) {

      const isWorking =
        shift !== '' && shift !== 'off'

      if (isWorking) {

        // Если был только один выходной,
        // следующий рабочий день запрещён.
        if (hasWorked && offStreak === 1) {
          return false
        }

        // После двух выходных начинаем новый блок.
        if (offStreak >= 2) {
          workStreak = 0
        }

        workStreak++
        offStreak = 0
        hasWorked = true

        // Максимум 5 рабочих дней подряд.
        if (workStreak > 5) {
          return false
        }

      } else {

        if (hasWorked) {
          offStreak++

          // Два выходных подряд завершают блок.
          if (offStreak >= 2) {
            workStreak = 0
          }
        }
      }
    }

    return true
  }

  // ==================================================
  // --- АВТОМАТИЧЕСКАЯ ГЕНЕРАЦИЯ ГРАФИКА ---
  // ==================================================

  const generateSchedule = async () => {

    const agents = employees.filter(
      emp => emp.role === 'Customer Support'
    )

    if (agents.length !== 3) {
      return alert('Для генерации нужны ровно 3 оператора')
    }

    // 1. Постоянный ночной сотрудник.
    const nightAgent =
      agents.find(a => a.shiftPreference === 'night') || agents[0]

    const others = agents.filter(
      a => a.id !== nightAgent.id
    )

    // 2. Получаем предыдущую неделю.
    const previousStart = new Date(startOfWeek)

    previousStart.setDate(
      previousStart.getDate() - 7
    )

    const previousWeekId =
      previousStart.toISOString().split('T')[0]

    let previousSchedule = {}
    let hasPreviousWeek = false

    try {

      const previousDoc = await getDoc(
        doc(db, 'schedules', previousWeekId)
      )

      if (previousDoc.exists()) {
        previousSchedule =
          previousDoc.data().data || {}

        hasPreviousWeek = true
      }

    } catch (error) {
      console.error(
        'Ошибка загрузки предыдущей недели:',
        error
      )

      return alert('Не удалось загрузить предыдущую неделю')
    }

    // 3. Создаём даты предыдущей недели.
    const previousDays = []

    for (let i = 0; i < 7; i++) {
      const d = new Date(previousStart)

      d.setDate(previousStart.getDate() + i)

      previousDays.push(
        d.toISOString().split('T')[0]
      )
    }

    // 4. Шаблоны смен.

    // Ночной сотрудник:
    // Пн-Вт выходные, Ср-Вс ночь.
    const p1 = [
      'off',
      'off',
      '00-08',
      '00-08',
      '00-08',
      '00-08',
      '00-08'
    ]

    // Заменяющий:
    // Пн-Вт ночь, Ср-Чт выходные,
    // Пт-Вс вечер.
    const p2 = [
      '00-08',
      '00-08',
      'off',
      'off',
      '16-00',
      '16-00',
      '16-00'
    ]

    // Вечерний:
    // Пн-Чт вечер, Пт-Сб выходные,
    // Вс утро.
    const p3 = [
      '16-00',
      '16-00',
      '16-00',
      '16-00',
      'off',
      'off',
      '09-17'
    ]

    // 5. Определяем порядок ротации.
    const oneWeek =
      1000 * 60 * 60 * 24 * 7

    const weekNumber = Math.floor(
      startOfWeek.getTime() / oneWeek
    )

    const preferredIndex =
      ((weekNumber % 2) + 2) % 2

    // Сначала пробуем предпочтительный вариант,
    // затем альтернативный.
    const candidates = [
      preferredIndex,
      1 - preferredIndex
    ]

    let selectedSchedule = null
    let selectedIndex = null

    // 6. Проверяем оба варианта распределения.
    for (const index of candidates) {

      const subAgent = others[index]
      const eveAgent = others[1 - index]

      const candidate = {}

      agents.forEach(employee => {
        candidate[employee.id] = {}
      })

      // Заполняем новую неделю.
      weekDays.forEach((day, i) => {

        candidate[nightAgent.id][day.dateString] = p1[i]

        candidate[subAgent.id][day.dateString] = p2[i]

        candidate[eveAgent.id][day.dateString] = p3[i]

      })

      // 7. Проверяем каждого сотрудника.
      // Предыдущая неделя + новая неделя.

      const isValid = agents.every(employee => {

        const previousShifts = previousDays.map(
          date =>
            previousSchedule[employee.id]?.[date] || ''
        )

        const currentShifts = weekDays.map(
          day =>
            candidate[employee.id][day.dateString] || ''
        )

        const fullShifts = [
          ...previousShifts,
          ...currentShifts
        ]

        return checkRest(fullShifts)
      })

      if (isValid) {

        selectedSchedule = candidate
        selectedIndex = index

        break
      }
    }

    // 8. Если оба варианта нарушают правила.
    if (!selectedSchedule) {

      return alert(
        'Не удалось составить график без нарушения правил отдыха.\n\n' +
        'Проверь предыдущую неделю или измени смены вручную.'
      )
    }

    // 9. Получаем назначенных сотрудников.
    const subAgent = others[selectedIndex]
    const eveAgent = others[1 - selectedIndex]

    // 10. Сохраняем график.
    try {

      await setDoc(
        doc(db, 'schedules', weekId),
        { data: selectedSchedule },
        { merge: true }
      )

      setScheduleData(selectedSchedule)

      let message =
        `График успешно создан!\n\n` +
        `Ночной: ${nightAgent.name}\n` +
        `Заменяющий: ${subAgent.name}\n` +
        `Вечерний: ${eveAgent.name}\n\n` +
        `Проверка отдыха пройдена.`

      if (!hasPreviousWeek) {
        message +=
          '\n\nВнимание: предыдущая неделя не найдена. Проверена только текущая неделя.'
      }

      alert(message)

    } catch (error) {

      console.error('Ошибка генерации:', error)

      alert('Не удалось сохранить график')
    }
  }

  // ==================================================
  // --- СТИЛИ ---
  // ==================================================

  const getShiftStyle = (shift) => {

    switch (shift) {

      case '09-17':
        return {
          bg: '#f39c12',
          text: 'white',
          label: '09-17'
        }

      case '16-00':
        return {
          bg: '#3498db',
          text: 'white',
          label: '16-00'
        }

      case '00-08':
        return {
          bg: '#9b59b6',
          text: 'white',
          label: '00-08'
        }

      case 'off':
        return {
          bg: '#2a2a2a',
          text: '#999',
          label: 'OFF'
        }

      default:
        return {
          bg: 'transparent',
          text: '#444',
          label: '+'
        }
    }
  }

  // ==================================================
  // --- RENDER ---
  // ==================================================

  return (

    <div className='scheduleWrapper'>

      <div className='blockTitleNav'>

        <h1>Schedule</h1>

        <div className='blockTitleNav__nav'>

          <div className='blockTitleNav__nav_weekNav'>

            <button
              className='blockTitleNav__nav_weekNav_prevWeek'
              onClick={prevWeek}
            >
              {'<'}
            </button>

            <div>
              {formatDate(startOfWeek)} — {formatDate(endOfWeek)}, {date.getFullYear()}
            </div>

            <button
              className='blockTitleNav__nav_weekNav_nextWeek'
              onClick={nextWeek}
            >
              {'>'}
            </button>

          </div>

          {userRole === 'Team Lead' && (

            <button
              onClick={generateSchedule}
              style={{
                backgroundColor: '#e67e22',
                color: 'white',
                border: 'none',
                padding: '0 20px',
                height: '40px',
                borderRadius: '10px',
                cursor: 'pointer',
                fontWeight: 'bold',
                fontSize: '16px'
              }}
            >
              Auto-Generate
            </button>

          )}

          <button
            className='blockTitleNav__nav_today'
            onClick={today}
          >
            Today
          </button>

        </div>

      </div>

      <div className='blockSchedule'>

        <div className='blockSchedule__boxContent'>

          <div className='blockSchedule__boxContent_header'>

            <div className='blockSchedule__boxContent_header_worker'>
              Employee
            </div>

            {weekDays.map((day, index) => (

              <div
                className='blockSchedule__boxContent_header_days'
                key={index}
              >
                <p>{day.dayName}</p>
                <p>{day.dayNumber}</p>
              </div>

            ))}

          </div>

          <div className='blockSchedule__boxContent_body'>

            {employees
              .filter(emp => emp.role === 'Customer Support')
              .map((employee) => (

                <div
                  className='blockSchedule__boxContent_row'
                  key={employee.id}
                >

                  <div className='nameBlock'>

                    <div className='nameBlock_circle'>
                      <p>
                        {employee.name
                          ? employee.name.charAt(0)
                          : 'U'}
                      </p>
                    </div>

                    <div>
                      <p className='employeeName'>
                        {employee.name || 'Unknown'}
                      </p>

                      <p className='employeeRole'>
                        {employee.role || 'No role'}
                      </p>
                    </div>

                  </div>

                  {weekDays.map((day, index) => {

                    const shift =
                      scheduleData[employee.id]?.[day.dateString] || ''

                    const style = getShiftStyle(shift)

                    const isNotHisRow =
                      userRole === 'Customer Support' &&
                      employee.id !== currentUserId

                    const isAlreadyChosen =
                      userRole === 'Customer Support' &&
                      hasUserWish &&
                      shift === ''

                    const isDisabled =
                      isNotHisRow || isAlreadyChosen

                    return (

                      <div
                        className='shiftCell'
                        key={index}
                      >

                        <button
                          onClick={() =>
                            handleCellClick(
                              employee.id,
                              day.dateString,
                              shift,
                              index,
                              employee.shiftPreference
                            )
                          }

                          disabled={isDisabled}

                          style={{
                            padding: shift === '' ? '0' : '8px 12px',
                            borderRadius: '5px',
                            background: style.bg,
                            color: style.text,
                            border: shift === ''
                              ? '1px dashed #444'
                              : 'none',
                            cursor: isDisabled
                              ? 'not-allowed'
                              : 'pointer',
                            opacity: isDisabled ? 0.3 : 1,
                            fontWeight: 'bold',
                            width: shift === '' ? '40px' : '90%',
                            height: shift === '' ? '30px' : 'auto',
                            fontSize: shift === '' ? '18px' : '14px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            margin: '0 auto'
                          }}
                        >
                          {style.label}
                        </button>

                      </div>

                    )
                  })}

                </div>

              ))}

          </div>

        </div>

      </div>

    </div>

  )
}

export default Schedule
