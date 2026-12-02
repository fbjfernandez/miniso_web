from selenium.common.exceptions import NoSuchElementException, StaleElementReferenceException
from selenium.webdriver.common.by import By
from selenium.webdriver.support import expected_conditions as EC
from selenium.webdriver.support.ui import WebDriverWait


class LoginPage:
    TXT_USUARIO = (By.ID, "login-user")
    TXT_CLAVE = (By.ID, "login-pass")
    BTN_INGRESAR = (By.CSS_SELECTOR, "button.btn-login")
    ERROR = (By.CSS_SELECTOR, "#login-error .alert-error")
    EXCEPCIONES_DOM = (StaleElementReferenceException, NoSuchElementException)

    def __init__(self, driver, base_url, timeout=45):
        self.driver = driver
        self.base_url = base_url
        self.espera = WebDriverWait(driver, timeout, ignored_exceptions=self.EXCEPCIONES_DOM)

    def abrir(self):
        self.driver.get(self.base_url)
        self.espera.until(EC.visibility_of_element_located(self.TXT_USUARIO))
        return self

    def iniciar_sesion(self, usuario, clave):
        self.espera.until(lambda d: self._escribir(d, self.TXT_USUARIO, usuario))
        self.espera.until(lambda d: self._escribir(d, self.TXT_CLAVE, clave))
        self.espera.until(lambda d: self._pulsar(d, self.BTN_INGRESAR))
        return self

    def mensaje_error(self):
        return self.espera.until(EC.visibility_of_element_located(self.ERROR)).text

    def _escribir(self, driver, localizador, texto):
        campo = driver.find_element(*localizador)
        campo.clear()
        campo.send_keys(texto)
        return campo.get_attribute("value") == texto

    def _pulsar(self, driver, localizador):
        driver.find_element(*localizador).click()
        return True
