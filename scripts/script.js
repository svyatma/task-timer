// Функция для управления таймером
function setupTimerControl() {
    // Элементы для таймера
    const hoursElement = document.getElementById('hours');
    const minutesElement = document.getElementById('minutes');
    const secondsElement = document.getElementById('seconds');
    const timerDisplay = document.querySelector('.timer-display');
    const timerContainer = document.querySelector('.timer-container');
    const timelineElement = document.querySelector('.timeline');
    
    // Переменные для таймера
    let timer = null;
    let elapsedTime = 0;
    let isRunning = false;
    let clickTimeout = null;
    let clickCount = 0;
    
    // Переменные для отслеживания текущего сегмента времени
    let currentSegmentStartTime = null;
    let currentSegmentElement = null;
    
    // Исходные цвета
    const originalColors = {
        background: '#C4FFD0',
        color: '#0F3618'
    };
    
    // Цвета для паузы
    const pauseColors = {
        background: '#FFF9BC',
        color: '#36350F'
    };
    
    // Ключи для Local Storage
    const STORAGE_KEYS = {
        ELAPSED_TIME: 'tracker_elapsed_time',
        IS_RUNNING: 'tracker_is_running',
        START_TIMESTAMP: 'tracker_start_timestamp',
        SEGMENTS: 'tracker_segments' // Для сохранения сегментов
    };
    
    // Массив для хранения сегментов времени
    let timeSegments = [];
    
		// Загрузка сегментов из Local Storage
		function loadSegments() {
				const savedSegments = localStorage.getItem(STORAGE_KEYS.SEGMENTS);
				console.log('Загружено из localStorage:', savedSegments);
				
				if (savedSegments) {
						try {
								const parsed = JSON.parse(savedSegments);
								
								// Миграция: добавляем id старым сегментам, у которых его нет
								timeSegments = parsed.map(segment => {
										if (!segment.id) {
												return {
														...segment,
														id: Date.now() + Math.random() // Генерируем новый id
												};
										}
										return segment;
								});
								
								console.log('После миграции:', timeSegments);
								
								// Сразу сохраняем обновленные данные с id
								saveSegments();
						} catch (e) {
								console.error('Ошибка загрузки сегментов:', e);
								timeSegments = [];
						}
				} else {
						timeSegments = [];
				}
				
				// Всегда перерисовываем с актуальными данными
				renderSegments();
		}
    
    // Сохранение сегментов в Local Storage
    function saveSegments() {
        localStorage.setItem(STORAGE_KEYS.SEGMENTS, JSON.stringify(timeSegments));
    }
    
    // Функция для получения текущего времени в минутах от начала дня
    function getCurrentDayMinutes() {
        const now = new Date();
        return now.getHours() * 60 + now.getMinutes();
    }
    
    // Функция для создания нового сегмента
    function createSegment(startMinutes, isActive = true) {
        const segment = document.createElement('div');
        segment.className = 'timeline-segment';
        segment.style.position = 'absolute';
        segment.style.bottom = '0';
        segment.style.height = '100%';
        segment.style.backgroundColor = isActive ? '#8BD7EB' : '#5EC8E5';
        segment.style.left = '0';
        segment.style.width = '0';
        segment.style.pointerEvents = 'auto'; // Включаем возможность клика
        segment.style.cursor = 'pointer';
        segment.style.transition = 'background-color 0.3s ease';
        
        // Сохраняем данные сегмента
        segment.dataset.startMinutes = startMinutes;
        segment.dataset.endMinutes = null;
        segment.dataset.active = isActive ? 'true' : 'false';
        segment.dataset.id = Date.now() + Math.random(); // Уникальный ID
        
        // Добавляем обработчик двойного клика для удаления
        segment.addEventListener('dblclick', function(e) {
            e.stopPropagation(); // Предотвращаем всплытие события
            deleteSegment(segment);
        });
        
        timelineElement.appendChild(segment);
        return segment;
    }
    
		// Функция для удаления сегмента
		function deleteSegment(segmentElement) {
				// Получаем ID сегмента как строку
				const segmentId = segmentElement.dataset.id;
				
				if (!segmentId) {
						console.error('Сегмент без id, не можем удалить из массива');
						segmentElement.remove();
						return;
				}
				
				// Удаляем из DOM
				segmentElement.remove();
				
				// Приводим id к строке при сравнении
				const beforeLength = timeSegments.length;
				timeSegments = timeSegments.filter(s => String(s.id) !== String(segmentId));
				
				console.log(`Удален сегмент ${segmentId}. Было: ${beforeLength}, стало: ${timeSegments.length}`);
				
				// Если это текущий активный сегмент, сбрасываем указатели
				if (currentSegmentElement === segmentElement) {
						currentSegmentElement = null;
						currentSegmentStartTime = null;
				}
				
				// Сохраняем обновленный массив сегментов
				saveSegments();
		}
    
    // Функция для обновления ширины сегмента
    function updateSegmentWidth(segment, startMinutes, endMinutes) {
        const timelineWidth = timelineElement.offsetWidth;
        const startPercent = (startMinutes / (24 * 60)) * 100;
        const endPercent = (endMinutes / (24 * 60)) * 100;
        const widthPercent = endPercent - startPercent;
        
        segment.style.left = startPercent + '%';
        segment.style.width = widthPercent + '%';
    }
    
    // Функция для завершения текущего сегмента
    function completeCurrentSegment() {
        if (currentSegmentElement && currentSegmentStartTime !== null) {
            const endMinutes = getCurrentDayMinutes();
            const startMinutes = currentSegmentStartTime;
            
            // Обновляем внешний вид сегмента (завершенный)
            currentSegmentElement.style.backgroundColor = '#5EC8E5';
            currentSegmentElement.dataset.active = 'false';
            currentSegmentElement.dataset.endMinutes = endMinutes;
            
            // Обновляем ширину сегмента
            updateSegmentWidth(currentSegmentElement, startMinutes, endMinutes);
            
            // Сохраняем сегмент в массив
            timeSegments.push({
                id: currentSegmentElement.dataset.id,
                start: startMinutes,
                end: endMinutes,
                active: false
            });
            
            // Очищаем текущий сегмент
            currentSegmentElement = null;
            currentSegmentStartTime = null;
            
            // Сохраняем сегменты
            saveSegments();
        }
    }
    
		// Функция для рендеринга всех сегментов из массива
		function renderSegments() {
				// Удаляем все существующие сегменты
				const existingSegments = document.querySelectorAll('.timeline-segment');
				existingSegments.forEach(segment => segment.remove());
				
				console.log('Рендеринг сегментов:', timeSegments); // Для отладки
				
				// Восстанавливаем завершенные сегменты
				timeSegments.forEach(segmentData => {
						const segmentElement = createSegment(segmentData.start, false);
						segmentElement.dataset.id = segmentData.id;
						segmentElement.dataset.endMinutes = segmentData.end;
						updateSegmentWidth(segmentElement, segmentData.start, segmentData.end);
				});
				
				// Восстанавливаем активный сегмент, если он есть
				if (currentSegmentElement) {
						timelineElement.appendChild(currentSegmentElement);
				}
		}
    
    // Функция для применения цветов в зависимости от состояния
    function applyColors() {
        if (isRunning) {
            // Состояние "плей" - исходные цвета
            timerDisplay.style.backgroundColor = originalColors.background;
            timerContainer.style.color = originalColors.color;
        } else if (elapsedTime > 0) {
            // Состояние "пауза" - специальные цвета
            timerDisplay.style.backgroundColor = pauseColors.background;
            timerContainer.style.color = pauseColors.color;
        } else {
            // Состояние "стоп" - исходные цвета
            timerDisplay.style.backgroundColor = originalColors.background;
            timerContainer.style.color = originalColors.color;
        }
    }
    
    // 1. Загрузка состояния из Local Storage
    function loadState() {
        const savedElapsedTime = localStorage.getItem(STORAGE_KEYS.ELAPSED_TIME);
        const savedIsRunning = localStorage.getItem(STORAGE_KEYS.IS_RUNNING);
        const savedStartTimestamp = localStorage.getItem(STORAGE_KEYS.START_TIMESTAMP);
        
        // Загружаем сегменты
        loadSegments();
        
        if (savedElapsedTime) {
            elapsedTime = parseInt(savedElapsedTime, 10);
            
            // В функции loadState(), когда восстанавливаем запущенный таймер
						if (savedIsRunning === 'true' && savedStartTimestamp) {
								const now = Date.now();
								const startTime = parseInt(savedStartTimestamp, 10);
								const timePassed = now - startTime;
								
								// Обновляем elapsedTime с учетом времени, прошедшего с момента старта
								elapsedTime += timePassed;
								isRunning = true;
								
								// Создаем новый сегмент, который начинается с текущего момента
								// Не пытаемся восстановить старый сегмент, создаем новый
								currentSegmentStartTime = getCurrentDayMinutes();
								currentSegmentElement = createSegment(currentSegmentStartTime, true);
								
								// Запускаем таймер
								startTimerFromStorage();
						} else {
                // Таймер был на паузе или остановлен
                isRunning = false;
            }
            
            updateTimerDisplay();
            applyColors(); // Применяем цвета после загрузки состояния
        } else {
            // Если нет сохраненного состояния, устанавливаем исходные цвета
            applyColors();
        }
    }
    
    // 2. Сохранение состояния в Local Storage
    function saveState() {
        // Сохраняем текущее состояние
        localStorage.setItem(STORAGE_KEYS.ELAPSED_TIME, elapsedTime.toString());
        localStorage.setItem(STORAGE_KEYS.IS_RUNNING, isRunning.toString());
        
        // Если таймер запущен, сохраняем время старта
        if (isRunning) {
            localStorage.setItem(STORAGE_KEYS.START_TIMESTAMP, Date.now().toString());
        } else {
            localStorage.removeItem(STORAGE_KEYS.START_TIMESTAMP);
        }
        
        // Сохраняем сегменты
        saveSegments();
    }
    
    // 3. Сохранение состояния при закрытии вкладки/браузера
    function saveStateOnUnload() {
        // Если таймер запущен, ставим его на паузу перед сохранением
        if (isRunning) {
            // Завершаем текущий сегмент
            completeCurrentSegment();
            
            // Останавливаем таймер, но НЕ обнуляем elapsedTime
            isRunning = false;
            if (timer) {
                clearInterval(timer);
                timer = null;
            }
            
            // Применяем цвета для паузы
            applyColors();
            
            // Сохраняем состояние как "на паузе"
            localStorage.setItem(STORAGE_KEYS.ELAPSED_TIME, elapsedTime.toString());
            localStorage.setItem(STORAGE_KEYS.IS_RUNNING, 'false');
            localStorage.removeItem(STORAGE_KEYS.START_TIMESTAMP);
            
            // Сохраняем сегменты
            saveSegments();
        } else {
            // Если уже на паузе или остановлен, просто сохраняем текущее состояние
            saveState();
        }
    }
    
    // 4. Сохранение состояния при скрытии вкладки (без паузы)
    function saveStateOnVisibilityChange() {
        // Просто сохраняем текущее состояние без остановки таймера
        saveState();
    }
    
    // 5. Очистка состояния из Local Storage
    function clearState() {
        localStorage.removeItem(STORAGE_KEYS.ELAPSED_TIME);
        localStorage.removeItem(STORAGE_KEYS.IS_RUNNING);
        localStorage.removeItem(STORAGE_KEYS.START_TIMESTAMP);
        // НЕ очищаем сегменты! localStorage.removeItem(STORAGE_KEYS.SEGMENTS);
    }
    
    // 6. Функция для форматирования времени таймера
    function formatTime(ms) {
        const totalSeconds = Math.floor(ms / 1000);
        const hours = Math.floor(totalSeconds / 3600);
        const minutes = Math.floor((totalSeconds % 3600) / 60);
        const seconds = totalSeconds % 60;
        
        return {
            hours: hours.toString().padStart(2, '0'),
            minutes: minutes.toString().padStart(2, '0'),
            seconds: seconds.toString().padStart(2, '0')
        };
    }
    
    // 7. Функция для обновления отображения таймера
    function updateTimerDisplay() {
        const time = formatTime(elapsedTime);
        
        hoursElement.textContent = time.hours;
        minutesElement.textContent = time.minutes;
        secondsElement.textContent = time.seconds;
    }
    
		// 8. Функция для старта таймера (обычный старт)
		function startTimer() {
				if (isRunning) return;
				
				isRunning = true;
				const startTime = Date.now() - elapsedTime;
				
				// Создаем новый сегмент, который начинается СЕЙЧАС
				// Не вычитаем elapsedTime! Сегмент должен расти от текущего момента
				currentSegmentStartTime = getCurrentDayMinutes(); // Текущее время в минутах
				currentSegmentElement = createSegment(currentSegmentStartTime, true);
				
				timer = setInterval(() => {
						elapsedTime = Date.now() - startTime;
						updateTimerDisplay();
						
						// Обновляем ширину активного сегмента
						if (currentSegmentElement && currentSegmentStartTime !== null) {
								const currentMinutes = getCurrentDayMinutes();
								// Ширина сегмента = текущее время - время старта сегмента
								updateSegmentWidth(currentSegmentElement, currentSegmentStartTime, currentMinutes);
						}
				}, 1000);
				
				applyColors(); // Применяем цвета для состояния "плей"
				saveState(); // Сохраняем состояние сразу после старта
		}
    
    // 9. Функция для старта таймера из сохраненного состояния
    function startTimerFromStorage() {
        if (!isRunning) return;
        
        const startTime = Date.now() - elapsedTime;
        
        timer = setInterval(() => {
            elapsedTime = Date.now() - startTime;
            updateTimerDisplay();
            
            // Обновляем ширину активного сегмента
            if (currentSegmentElement && currentSegmentStartTime !== null) {
                const currentMinutes = getCurrentDayMinutes();
                updateSegmentWidth(currentSegmentElement, currentSegmentStartTime, currentMinutes);
            }
        }, 1000);
        
        applyColors(); // Применяем цвета для состояния "плей"
    }
    
    // 10. Функция для паузы таймера
    function pauseTimer() {
        if (!isRunning) return;
        
        // Завершаем текущий сегмент
        completeCurrentSegment();
        
        isRunning = false;
        clearInterval(timer);
        timer = null;
        
        applyColors(); // Применяем цвета для состояния "пауза"
        saveState(); // Сохраняем состояние при паузе
    }
    
    // 11. Функция для остановки таймера
    function stopTimer() {
        isRunning = false;
        clearInterval(timer);
        timer = null;
        
        // Завершаем текущий сегмент (сохраняем его)
        if (currentSegmentElement) {
            completeCurrentSegment();
        }
        
        // Обнуляем время
        elapsedTime = 0;
        
        // Обновляем отображение
        updateTimerDisplay();
        applyColors(); // Применяем исходные цвета для состояния "стоп"
        saveState(); // Сохраняем состояние (но сегменты остаются)
    }
    
    // 12. Функция для управления таймером по пробелу
    function setupSpacebarControl() {
        let spacebarTimeout = null;
        let spacebarCount = 0;
        
        document.addEventListener('keydown', function(event) {
            // Проверяем, что нажат пробел и не нажаты другие модификаторы
            if (event.code === 'Space' && !event.ctrlKey && !event.altKey && !event.metaKey && !event.shiftKey) {
                event.preventDefault(); // Предотвращаем прокрутку страницы
                
                spacebarCount++;
                
                if (spacebarCount === 1) {
                    spacebarTimeout = setTimeout(() => {
                        // Одинарное нажатие пробела: плей/пауза
                        if (isRunning) {
                            pauseTimer();
                        } else {
                            startTimer();
                        }
                        spacebarCount = 0;
                    }, 300);
                } else if (spacebarCount === 2) {
                    // Двойное быстрое нажатие пробела: стоп
                    clearTimeout(spacebarTimeout);
                    stopTimer();
                    spacebarCount = 0;
                }
            }
        });
    }
    
    // Инициализация таймера
    function initTimer() {
        // Загружаем сохраненное состояние таймера
        loadState();
        
        // Обработчик клика для таймера
        timerDisplay.addEventListener('click', function(e) {
            clickCount++;
            
            if (clickCount === 1) {
                clickTimeout = setTimeout(() => {
                    if (isRunning) {
                        pauseTimer();
                    } else {
                        startTimer();
                    }
                    clickCount = 0;
                }, 300);
            } else if (clickCount === 2) {
                clearTimeout(clickTimeout);
                stopTimer(); // Стоп теперь сохраняет сегмент, а не удаляет
                clickCount = 0;
            }
        });
        
        // Включаем управление по пробелу
        setupSpacebarControl();
        
        // Сохранение состояния при закрытии вкладки/браузера (СТАВИМ НА ПАУЗУ)
        window.addEventListener('beforeunload', saveStateOnUnload);
        
        // Сохранение состояния при скрытии вкладки (БЕЗ ПАУЗЫ)
        document.addEventListener('visibilitychange', function() {
            if (document.hidden) {
                // Просто сохраняем состояние, но таймер продолжает работать
                saveStateOnVisibilityChange();
            } else {
                // При возвращении на вкладку
                // Если таймер был запущен, нужно обновить elapsedTime
                if (isRunning && timer) {
                    // Перезапускаем таймер с обновленным временем
                    clearInterval(timer);
                    const startTime = Date.now() - elapsedTime;
                    
                    timer = setInterval(() => {
                        elapsedTime = Date.now() - startTime;
                        updateTimerDisplay();
                        
                        // Обновляем ширину активного сегмента
                        if (currentSegmentElement && currentSegmentStartTime !== null) {
                            const currentMinutes = getCurrentDayMinutes();
                            updateSegmentWidth(currentSegmentElement, currentSegmentStartTime, currentMinutes);
                        }
                    }, 1000);
                }
            }
        });
        
        // Обновление ширины сегментов при изменении размера окна
        window.addEventListener('resize', function() {
            renderSegments();
        });
        
        // Периодическое автосохранение каждые 30 секунд
        setInterval(() => {
            if (isRunning) {
                saveState();
            }
        }, 30000);
    }
    
    // Запускаем инициализацию таймера
    initTimer();
}

// Функция для движения элемента time-now по временной шкале
function setupTimeNowIndicator() {
    const timeNowElement = document.querySelector('.time-now');
    const timelineElement = document.querySelector('.timeline');
    
    if (!timeNowElement || !timelineElement) return;
    
    // Получаем ширину элемента из CSS (или вычисляем)
    function getElementWidth() {
        // Берем ширину из computed style или используем фиксированное значение 3px
        return parseFloat(getComputedStyle(timeNowElement).width) || 3;
    }
    
    // Функция для расчета позиции на основе текущего времени
    function updateTimeNowPosition() {
        const now = new Date();
        const currentHours = now.getHours();
        const currentMinutes = now.getMinutes();
        const currentSeconds = now.getSeconds();
        
        // Переводим текущее время в минуты от начала дня (с учетом секунд для плавности)
        const currentTotalMinutes = currentHours * 60 + currentMinutes + (currentSeconds / 60);
        
        // Всего минут в дне: 24 * 60 = 1440 минут
        const totalDayMinutes = 24 * 60;
        
        // Рассчитываем процент позиции от 0 до 1
        const positionPercentage = currentTotalMinutes / totalDayMinutes;
        
        // Получаем ширину временной шкалы
        const timelineWidth = timelineElement.offsetWidth;
        
        // Получаем ширину самого элемента time-now
        const elementWidth = getElementWidth();
        
        // ВАРИАНТ Б: позиционирование через right (правый край на позиции времени)
        // Рассчитываем отступ справа: 
        // Если время = 0% (00:00) -> right = 100% ширины
        // Если время = 100% (24:00) -> right = 0
        const rightPosition = timelineWidth * (1 - positionPercentage);
        
        // Применяем позиционирование
        timeNowElement.style.right = rightPosition + 'px';
        timeNowElement.style.left = 'auto'; // Сбрасываем left, если был задан
        
        // Альтернативно ВАРИАНТ А (через left) - закомментирован
        // const leftPosition = (timelineWidth * positionPercentage) - elementWidth;
        // timeNowElement.style.left = Math.max(0, Math.min(leftPosition, timelineWidth - elementWidth)) + 'px';
        // timeNowElement.style.right = 'auto';
    }
    
    // Обновляем позицию сразу при загрузке
    updateTimeNowPosition();
    
    // Обновляем позицию каждую секунду для плавного движения
    setInterval(updateTimeNowPosition, 1000);
    
    // Обновляем позицию при изменении размера окна
    window.addEventListener('resize', updateTimeNowPosition);
    
    // Обновляем при изменении CSS (например, если ширина элемента меняется)
    const observer = new ResizeObserver(updateTimeNowPosition);
    observer.observe(timeNowElement);
    observer.observe(timelineElement);
}

// Инициализация при загрузке DOM
document.addEventListener('DOMContentLoaded', function() {
    setupTimerControl();
    setupTimeNowIndicator();
});