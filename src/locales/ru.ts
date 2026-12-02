export default {
  app: {
    name: 'Webcam Scan',
    language: 'Язык'
  },
  scanner: {
    title: 'Сканирование документов',
    subtitle: 'Разместите документ в кадре и проверьте границы',
    statusReady: 'Наведите камеру на документ',
    capturePhoto: 'Сделать фото',
    scanDocument: 'Сканировать',
    frameLabel: 'Область камеры',
    cameraNotReadyTitle: 'Камера не готова',
    cameraNotReadyDescription: 'Проверьте подключение камеры и разрешения системы',
    opencvLoadingTitle: 'Загрузка OpenCV',
    opencvLoadingDescription: 'Подготавливается модуль компьютерного зрения…',
    filterLabel: 'Обработка',
    filterColor: 'Цветной',
    filterGrayscale: 'Ч/Б',
    capturedTitle: 'Страницы',
    capturedEmpty: 'Отсканированные страницы появятся здесь',
    scrollLeft: 'Прокрутить влево',
    scrollRight: 'Прокрутить вправо',
    page: 'Страница',
    rotate: 'Повернуть',
    delete: 'Удалить',
    savePdf: 'Сохранить PDF',
    saveImages: 'Сохранить изображения',
    print: 'Печать',
    noDocument: 'Документ не найден в кадре',
    opencvError: 'Не удалось загрузить OpenCV'
  },
  errors: {
    cameraAccessDenied: 'Нет доступа к камере. Проверьте разрешения системы и приложения.',
    opencvFrameProcessing: 'Ошибка обработки кадра: ',
    opencvPerspectiveCorrection: 'Ошибка выпрямления документа: ',
    saveFailed: 'Не удалось сохранить файл',
    printFailed: 'Не удалось выполнить печать'
  }
}
